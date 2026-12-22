// Undo and Redo of a list's changes. Each reverses a change from the inverse
// it left (src/server/db/features/passages/passage-inverse.ts), and leaves
// one in turn.
import { and, eq, inArray, sql } from "drizzle-orm";
import { type GrimoireId, USER_ID, type UserId } from "@/domain/ids.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import {
  lockGrimoires,
  type PassageAddress,
} from "@/server/db/shared/grimoire-write-lock.ts";
import {
  passageChangeOpenTo,
  passageOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { passageChanges } from "@/server/db/tables/passage-changes.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";
import {
  type Inverse,
  isSameCadence,
  PASSAGE_INVERSE,
  type SavedChange,
  savePassageVersion,
} from "./passage-inverse.ts";
import { type RestorableCheckOff, reverseTask } from "./reverse-task.ts";
import type { ChangeOf, RefusedChange } from "./task-changes.ts";

interface PassageChange {
  readonly id: string;
  readonly inverse: unknown;
  readonly isLatest: boolean;
}

async function readPassageChange(
  tx: Transaction,
  user: UserId,
  { questId, listId }: PassageAddress,
  version: number,
): Promise<PassageChange | undefined> {
  const [row] = await tx
    .select({
      id: passageChanges.id,
      inverse: passageChanges.inverse,
      isLatest: sql<boolean>`${passages.version} = ${passageChanges.version}`,
    })
    .from(passageChanges)
    .innerJoin(passages, eq(passages.id, passageChanges.listId))
    .where(
      and(
        eq(passageChanges.listId, listId),
        eq(passageChanges.version, version),
        eq(passages.questId, questId),
        passageOpenTo(user),
      ),
    );
  return row;
}

// The check-off that reversing the change gives back, if its author still
// has an account. Locks the other people's accounts it needs. Call it before
// locking the quest, in the order that account deletion takes locks. That
// lock takes the acting account's too.
async function lockRestorableCheckOff(
  tx: Transaction,
  user: UserId,
  { after, checkOff, checkOffAfter }: Inverse,
): Promise<RestorableCheckOff | undefined> {
  if (
    checkOff === undefined ||
    after?.checkedOff === true ||
    checkOff.id === checkOffAfter?.id
  ) {
    return undefined;
  }
  const { recipients = [], ...event } = checkOff;
  const present = new Set([user]);
  const others = new Set([event.userId, ...recipients]);
  others.delete(user);
  if (others.size > 0) {
    const locked = await tx
      .select({ id: users.id })
      .from(users)
      .where(inArray(users.id, [...others]))
      .orderBy(users.id)
      .for("key share");
    for (const { id } of locked) {
      present.add(USER_ID.parse(id));
    }
  }
  if (!present.has(event.userId)) {
    return undefined;
  }
  return { event, recipients: recipients.filter((id) => present.has(id)) };
}

function isRecurrenceStarting({ kind, before, after }: Inverse): boolean {
  if (kind === "add") {
    return before?.recurring === true;
  }
  return (
    kind === "edit" &&
    before !== undefined &&
    after !== undefined &&
    !isSameCadence(before, after)
  );
}

async function reversePassageChange(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  { kind, version }: ChangeOf<"undo" | "redo">,
): Promise<RefusedChange | SavedChange> {
  const isRedo = kind === "redo";
  const change = await readPassageChange(tx, user, target, version);
  if (change === undefined) {
    return "missing";
  }
  const inverse = PASSAGE_INVERSE.safeParse(change.inverse).data;
  const isRedoInverse = inverse?.redo === true;
  if (inverse === undefined || isRedoInverse !== isRedo) {
    return "unchanged";
  }
  const restorable = await lockRestorableCheckOff(tx, user, inverse);
  // A task repeats again only in an Active quest.
  const active: GrimoireId[] = [];
  if (isRedo && isRecurrenceStarting(inverse)) {
    active.push(target.questId);
  }
  const locked = await lockGrimoires(tx, user, [target.questId], { active });
  // Another request can consume the inverse while we wait for the quest.
  const current = await readPassageChange(tx, user, target, version);
  if (locked === "missing" || current === undefined) {
    return "missing";
  }
  // Redo only while this is the list's latest change.
  if (current.inverse === null || (isRedo && !current.isLatest)) {
    return "unchanged";
  }
  const next = await reverseTask({ tx, user, restorable }, inverse);
  if (next === undefined) {
    return "unchanged";
  }
  await tx
    .update(passageChanges)
    .set({ inverse: null })
    .where(and(eq(passageChanges.id, current.id), passageChangeOpenTo(user)));
  const saved = await savePassageVersion(tx, user, [target.listId], next);
  return { ...saved, healed: restorable?.recipients };
}

export { reversePassageChange };
