// Puts a list item back as it was before a change
// (src/server/db/features/passages/passage-undo.ts), unless what the change
// saved has changed since.
import { and, eq, getTableColumns, inArray } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import { TASK_ID } from "@/domain/passages/task.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { TASK_COLUMNS } from "@/server/db/shared/grimoire-today.ts";
import { taskOpenTo } from "@/server/db/shared/owner-scope.ts";
import { events, sharedHealing } from "@/server/db/tables/events.ts";
import { tasks } from "@/server/db/tables/passages.ts";
import {
  flipped,
  type Inverse,
  isSameCadence,
  type SavedRow,
} from "./passage-inverse.ts";
import {
  insertionPosition,
  insertSplitParts,
  nextItem,
} from "./passage-moves.ts";

type Row = typeof tasks.$inferSelect;
type RowUpdate = Partial<typeof tasks.$inferInsert>;

// A check-off to give back to its author, and the people left of those who
// shared its healing. Their accounts are locked.
interface RestorableCheckOff {
  readonly event: Omit<NonNullable<Inverse["checkOff"]>, "recipients">;
  readonly recipients: readonly UserId[];
}

interface Scope {
  readonly tx: Transaction;
  readonly user: UserId;
  readonly restorable: RestorableCheckOff | undefined;
}

interface ExistingRows {
  readonly current: Row;
  readonly before: SavedRow;
  readonly after: SavedRow;
}

async function reverseCheckOff(
  { tx, restorable }: Scope,
  { after, checkOff, checkOffAfter }: Inverse,
): Promise<void> {
  if (checkOffAfter?.id === checkOff?.id) {
    return;
  }
  if (after?.checkedOff === true && checkOffAfter !== undefined) {
    await tx
      .delete(events)
      .where(
        and(eq(events.id, checkOffAfter.id), eq(events.questId, after.questId)),
      );
  }
  if (restorable === undefined) {
    return;
  }
  const { event, recipients } = restorable;
  const restored = await tx
    .insert(events)
    .values({ ...event, recordedAt: event.recordedAt ?? event.gainedAt })
    .onConflictDoNothing()
    .returning({ eventId: events.id });
  const healing = restored.flatMap(({ eventId }) =>
    recipients.map((userId) => ({ userId, eventId })),
  );
  if (healing.length > 0) {
    await tx.insert(sharedHealing).values(healing);
  }
}

// Whether a task still has the content and task state saved for reversal.
function isTaskAsSaved(current: Row, saved: SavedRow): boolean {
  return (
    current.text === saved.text &&
    current.listId === saved.listId &&
    current.taskNumber === saved.taskNumber &&
    current.checkedOff === saved.checkedOff &&
    current.recurring === saved.recurring &&
    current.cadence === saved.cadence
  );
}

// Only reverse edit fields that still have the values the edit saved.
// The resulting snapshots also limit Redo to the fields Undo restored.
function editBefore({ current, before, after }: ExistingRows): SavedRow {
  const saved = { ...before };
  if (current.text !== after.text) {
    saved.text = after.text;
  }
  if (
    current.taskNumber !== after.taskNumber ||
    !isSameCadence(current, after)
  ) {
    saved.recurring = after.recurring;
    saved.cadence = after.cadence;
    saved.recurringSince = after.recurringSince;
  }
  return saved;
}

// Gives a split list item its text back and removes the parts the split
// added. "changed", removing nothing, when any part has changed since.
async function unsplit(
  { tx, user }: Scope,
  added: readonly SavedRow[],
): Promise<"saved" | "changed"> {
  const ids = added.map(({ id }) => id);
  const parts = and(inArray(tasks.id, ids), taskOpenTo(user));
  const present = await tx.select(TASK_COLUMNS).from(tasks).where(parts);
  const arePartsAsSaved = added.every((part) =>
    present.some((row) => row.id === part.id && isTaskAsSaved(row, part)),
  );
  if (!arePartsAsSaved) {
    return "changed";
  }
  await tx.delete(tasks).where(parts);
  return "saved";
}

// Reverses all of the change but the item's own row, and answers what to
// save in that row. Undefined when nothing was reversed: what the change
// saved has changed since, or the change left nothing to put back.
async function reverseExisting(
  scope: Scope,
  inverse: Inverse,
  { current, before, after }: ExistingRows,
): Promise<RowUpdate | undefined> {
  switch (inverse.kind) {
    case "edit": {
      const update: RowUpdate = {};
      if (before.text !== after.text) {
        update.text = before.text;
      }
      if (!isSameCadence(before, after)) {
        update.recurring = before.recurring;
        update.cadence = before.cadence;
        update.recurringSince = before.recurringSince ?? null;
      }
      if (Object.keys(update).length === 0) {
        return undefined;
      }
      return update;
    }
    case "split": {
      if (current.text !== after.text || current.listId !== after.listId) {
        return undefined;
      }
      const added = inverse.added ?? [];
      if (inverse.redo === true) {
        if (added.length === 0) {
          return undefined;
        }
        await insertSplitParts(scope.tx, scope.user, current, added);
      } else if ((await unsplit(scope, added)) === "changed") {
        return undefined;
      }
      return { text: before.text };
    }
    case "check":
      if (
        current.taskNumber !== after.taskNumber ||
        current.checkedOff !== after.checkedOff ||
        (inverse.redo === true && current.checkedOffOn !== after.checkedOffOn)
      ) {
        return undefined;
      }
      await reverseCheckOff(scope, inverse);
      return {
        checkedOff: before.checkedOff,
        checkedOffOn: before.checkedOffOn,
      };
    default:
      return undefined;
  }
}

// Reverses the change, and answers the inverse that reverses it again.
// Undefined when it can't be reversed any more.
async function reverseTask(
  scope: Scope,
  inverse: Inverse,
): Promise<Inverse | undefined> {
  const { tx, user } = scope;
  const { before, after } = inverse;
  const recorded = after ?? before;
  if (recorded === undefined) {
    return undefined;
  }
  const target = and(
    eq(tasks.id, recorded.id),
    eq(tasks.questId, recorded.questId),
    taskOpenTo(user),
  );
  let columns:
    | typeof TASK_COLUMNS
    | ReturnType<typeof getTableColumns<typeof tasks>> = TASK_COLUMNS;
  if (inverse.redo === true && inverse.kind === "check") {
    columns = getTableColumns(tasks);
  }
  const [current] = await tx
    .select(columns)
    .from(tasks)
    .where(target)
    .for("update");
  if (after === undefined) {
    if (before === undefined || current !== undefined) {
      return undefined;
    }
    const position = await insertionPosition(
      tx,
      user,
      before.listId,
      inverse.neighbour,
    );
    await tx.insert(tasks).values({ ...before, position });
    return { ...flipped(inverse), after: { ...before, position } };
  }
  if (current === undefined) {
    return undefined;
  }
  if (before === undefined) {
    if (!isTaskAsSaved(current, after)) {
      return undefined;
    }
    const [removed] = await tx
      .delete(tasks)
      .where(target)
      .returning({ neighbour: nextItem(user, current) });
    const neighbour = TASK_ID.safeParse(removed?.neighbour).data;
    return { ...flipped(inverse), neighbour };
  }
  let restored = before;
  if (inverse.kind === "edit") {
    restored = editBefore({ current, before, after });
  }
  const update = await reverseExisting(scope, inverse, {
    current,
    before: restored,
    after,
  });
  if (update === undefined) {
    return undefined;
  }
  await tx.update(tasks).set(update).where(target);
  return { ...flipped(inverse), after: restored };
}

export type { RestorableCheckOff };
export { reverseTask };
