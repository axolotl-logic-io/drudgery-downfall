// The changes to what a list holds, each with an Undo: adding, editing,
// splitting and removing its items. An add locks its list. The others start
// from the item that their caller locked. Check-offs are in
// src/server/db/features/passages/check-off-writes.ts, and moves in
// src/server/db/features/passages/task-moves.ts.
import { and, eq, type SQL, sql } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/ids.ts";
import { LIST_PASSAGE_KIND, TASK_TEXT } from "@/domain/passages/passage.ts";
import type { TaskChange } from "@/domain/passages/task.ts";
import { TASK_RECORD } from "@/domain/passages/task-record.ts";
import type { Cadence } from "@/domain/streaks/streaks.ts";
import { recordEvents } from "@/server/db/features/experience/experience-writes.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import {
  type LockedTask,
  lockPassage,
  type PassageAddress,
} from "@/server/db/shared/grimoire-write-lock.ts";
import { taskOpenTo } from "@/server/db/shared/owner-scope.ts";
import { tasks } from "@/server/db/tables/passages.ts";
import { hasSameText } from "@/shared/rules/passages/task-text.ts";
import { checkOff } from "./check-off-writes.ts";
import {
  PASSAGE_INVERSE,
  SAVED_ROW,
  type SavedChange,
  type SavedRow,
  savePassageVersion,
  saveTaskChange,
} from "./passage-inverse.ts";
import {
  insertSplitParts,
  nextItem,
  reserveTaskNumbers,
} from "./passage-moves.ts";

type RefusedChange = "missing" | "invalid-text" | "unchanged";
type ChangeOf<Kind extends TaskChange["kind"]> = Extract<
  TaskChange,
  { kind: Kind }
>;

// A list item added from Quick Add. It goes above the others, and a task can
// start checked off.
interface QuickAdd {
  readonly kind: "quick-add";
  readonly text: string;
  readonly checkedOff?: boolean | undefined;
}

// Whether an item of the list already has the text. PostgreSQL can't fold
// every letter's case as hasSameText does, so this reads the texts.
async function hasItem(
  tx: Transaction,
  user: UserId,
  { questId, listId }: PassageAddress,
  text: string,
): Promise<boolean> {
  const items = await tx
    .select({ text: tasks.text })
    .from(tasks)
    .where(
      and(
        eq(tasks.questId, questId),
        eq(tasks.listId, listId),
        taskOpenTo(user),
      ),
    );
  return items.some((item) => hasSameText(item, text));
}

// Inserts the item, with its event, at the end of the list, or at the top
// from Quick Add. A task takes the quest's next number.
function insertItem(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  item: {
    readonly text: string;
    readonly cadence: Cadence | undefined;
    readonly isTask: boolean;
    readonly isAtTop: boolean;
  },
): Promise<SavedChange | "missing"> {
  const isRecurring = item.cadence !== undefined;
  let position = sql`greatest(max(position), -1) + 1`;
  if (item.isAtTop) {
    position = sql`coalesce(min(position), 1) - 1`;
  }
  return saveTaskChange(tx, user, target, {
    kind: "add",
    parts: sql`
      number as (
        update quests
        set next_task_number = next_task_number + 1
        where id = (select id from open_quest) and ${item.isTask}::boolean
        returning next_task_number - 1 as value
      ),
      task as (
        insert into list_items (
          quest_id, list_id, text, task_number, position,
          recurring, cadence, recurring_since
        )
        select
          id,
          ${target.listId},
          ${item.text},
          (select value from number),
          (
            select ${position} from list_items
            where list_id = ${target.listId} and quest_id = open_quest.id
          ),
          ${isRecurring},
          ${item.cadence ?? "daily"},
          case when ${isRecurring}::boolean then now() end
        from open_quest
        returning id, quest_id, jsonb_build_object('after', ${SAVED_ROW}) as saved
      ),
      adding as (
        insert into events (user_id, event, quest_id, source)
        select ${user}::uuid, 'adding', quest_id, id::text from task
      )
    `,
  });
}

async function addTask(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  change: ChangeOf<"add"> | QuickAdd,
): Promise<RefusedChange | SavedChange> {
  const isQuickAdd = change.kind === "quick-add";
  let cadence: Cadence | undefined;
  if (!isQuickAdd) {
    ({ cadence } = change);
  }
  const passage = await lockPassage(tx, user, target);
  // A Zotero List passage's references are read-only.
  const type = LIST_PASSAGE_KIND.safeParse(passage?.type).data;
  const isRecurring = cadence !== undefined;
  if (
    type === undefined ||
    (isRecurring && type !== "task") ||
    ((isRecurring || isQuickAdd) && passage?.status !== "active")
  ) {
    return "missing";
  }
  const text = TASK_TEXT.safeParse(change.text).data;
  if (text === undefined) {
    return "invalid-text";
  }
  if (isRecurring && (await hasItem(tx, user, target, text))) {
    return "unchanged";
  }
  const isTask = type === "task";
  const added = await insertItem(tx, user, target, {
    text,
    cadence,
    isTask,
    isAtTop: isQuickAdd,
  });
  if (
    added !== "missing" &&
    isTask &&
    isQuickAdd &&
    change.checkedOff === true
  ) {
    // Undo reverses the check-off first, as it does for a manual check.
    return checkOff(tx, user, TASK_RECORD.parse(added.after), true);
  }
  return added;
}

// What to save so the row repeats as requested: null stops it repeating.
// Undefined when nothing was requested or the row already does.
function cadenceUpdate(
  row: SavedRow,
  requested: Cadence | null | undefined,
): PgUpdateSetSource<typeof tasks> | undefined {
  if (requested === undefined) {
    return undefined;
  }
  const isRecurring = requested !== null;
  const cadence = requested ?? row.cadence;
  if (row.recurring === isRecurring && row.cadence === cadence) {
    return undefined;
  }
  let recurringSince: SQL | null = null;
  if (isRecurring) {
    recurringSince = sql`now()`;
  }
  return { recurring: isRecurring, cadence, recurringSince };
}

async function editTask(
  tx: Transaction,
  user: UserId,
  { task, status }: LockedTask,
  change: ChangeOf<"edit">,
): Promise<RefusedChange | SavedChange> {
  // Only an item of a Tasks passage has a number and can repeat.
  if (
    change.cadence !== undefined &&
    (status !== "active" || task.taskNumber === null)
  ) {
    return "missing";
  }
  const text = TASK_TEXT.safeParse(change.text).data;
  if (text === undefined) {
    return "invalid-text";
  }
  const recurrence = cadenceUpdate(task, change.cadence);
  if (text === task.text && recurrence === undefined) {
    return "unchanged";
  }
  const edit = tx
    .update(tasks)
    .set({ text, ...recurrence })
    .where(and(eq(tasks.id, task.id), taskOpenTo(user)))
    .returning({
      saved: sql`jsonb_build_object('after', ${SAVED_ROW})`.as("saved"),
    });
  return await saveTaskChange(tx, user, task, {
    kind: "edit",
    before: task,
    parts: sql`task as ${edit}`,
  });
}

// Undo puts the item back before the one that follows it now, if any.
function removeTask(
  tx: Transaction,
  user: UserId,
  { task }: LockedTask,
): Promise<RefusedChange | SavedChange> {
  const neighbour = sql`jsonb_build_object('neighbour', ${nextItem(user, task)})`;
  const removal = tx
    .delete(tasks)
    .where(and(eq(tasks.id, task.id), taskOpenTo(user)))
    .returning({ saved: sql`jsonb_strip_nulls(${neighbour})`.as("saved") });
  return saveTaskChange(tx, user, task, {
    kind: "remove",
    before: task,
    parts: sql`task as ${removal}`,
  });
}

// The task's text becomes the first of texts, and the rest become new list
// items right after it. A new task takes the next task numbers and repeats
// as the first does, unchecked.
async function splitTask(
  tx: Transaction,
  user: UserId,
  { task }: LockedTask,
  { texts }: ChangeOf<"split">,
): Promise<RefusedChange | SavedChange> {
  const { questId, listId, recurring, cadence } = task;
  const parts = TASK_TEXT.array().safeParse(texts).data;
  const [first, ...rest] = parts ?? [];
  if (first === undefined) {
    return "invalid-text";
  }
  const [kept] = await tx
    .update(tasks)
    .set({ text: first })
    .where(and(eq(tasks.id, task.id), taskOpenTo(user)))
    .returning({ id: tasks.id });
  if (kept === undefined) {
    return "missing";
  }
  let firstNumber: number | undefined;
  if (task.taskNumber !== null) {
    firstNumber = await reserveTaskNumbers(tx, questId, rest.length);
  }
  const added = await insertSplitParts(
    tx,
    user,
    task,
    rest.map((text, offset) => {
      let taskNumber: number | null = null;
      if (firstNumber !== undefined) {
        taskNumber = firstNumber + offset;
      }
      return { questId, listId, text, taskNumber, recurring, cadence };
    }),
  );
  await recordEvents(
    tx,
    { user, questId },
    "adding",
    added.map(({ id }) => id),
  );
  return await savePassageVersion(
    tx,
    user,
    [listId],
    PASSAGE_INVERSE.parse({
      kind: "split",
      before: task,
      after: { ...task, text: first },
      added,
    }),
  );
}

export type { ChangeOf, QuickAdd, RefusedChange };
export { addTask, editTask, removeTask, splitTask };
