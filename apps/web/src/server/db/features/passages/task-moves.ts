// Moves of one list item: to another place in its list, or to another list.
// Neither has an Undo. Both expire the open Redo of the lists they change.
// Each locks its quests, and then reads what it changes in later statements.
import { and, eq, sql } from "drizzle-orm";
import type { UserId } from "@/domain/ids.ts";
import {
  LIST_PASSAGE_KIND,
  type ListPassageKind,
} from "@/domain/passages/passage.ts";
import { readPassage } from "@/server/db/features/passages/passage-reads.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import {
  lockGrimoires,
  type PassageAddress,
} from "@/server/db/shared/grimoire-write-lock.ts";
import { moveBefore } from "@/server/db/shared/move-before.ts";
import { taskOpenTo } from "@/server/db/shared/owner-scope.ts";
import { tasks } from "@/server/db/tables/passages.ts";
import { convertTasks } from "./convert-tasks.ts";
import { type SavedChange, savePassageVersion } from "./passage-inverse.ts";
import {
  insertionPosition,
  lockItems,
  moveItemHistory,
  reserveTaskNumbers,
} from "./passage-moves.ts";
import type { ChangeOf, RefusedChange } from "./task-changes.ts";

// Moves an item among its list's others.
async function placeItem(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  change: ChangeOf<"place">,
): Promise<RefusedChange | SavedChange> {
  const { questId, listId } = target;
  if ((await lockGrimoires(tx, user, [questId])) === "missing") {
    return "missing";
  }
  const rows = await lockItems(tx, user, target);
  const position = moveBefore(
    tasks.id,
    rows.map(({ id }) => id),
    change.id,
    change.before,
  );
  if (typeof position === "string") {
    return position;
  }
  await tx
    .update(tasks)
    .set({ position })
    .where(and(eq(tasks.listId, listId), taskOpenTo(user)));
  return savePassageVersion(tx, user, [listId]);
}

// Moves an item to another list, whose quest must be Active, and saves the
// version of the list it leaves.
async function moveItem(
  tx: Transaction,
  user: UserId,
  target: PassageAddress,
  { id, destination, destinationGrimoire, before }: ChangeOf<"move">,
): Promise<RefusedChange | SavedChange> {
  const { questId: source, listId } = target;
  const questId = destinationGrimoire ?? source;
  const locked = await lockGrimoires(tx, user, [source, questId], {
    active: [questId],
  });
  if (locked === "missing") {
    return "missing";
  }
  const [row] = await lockItems(tx, user, target, id);
  if (row === undefined) {
    return "missing";
  }
  if (destination === listId) {
    return "unchanged";
  }
  const passage = await readPassage(tx, user, questId, destination);
  const to = LIST_PASSAGE_KIND.safeParse(passage?.type).data;
  if (to === undefined) {
    return "missing";
  }
  // Only an item of a Tasks passage has a number.
  let from: ListPassageKind = "task";
  if (row.taskNumber === null) {
    from = "tally";
  }
  const isChangingGrimoire = questId !== source;
  // Convert out of Tasks before changing scope, and into Tasks afterward,
  // so the check-off and the next number belong to their respective quests.
  const shouldConvertAfterMove = isChangingGrimoire && to === "task";
  if (!shouldConvertAfterMove) {
    await convertTasks(tx, { user, questId: source }, [row], { from, to });
  }
  const relocated: Partial<typeof tasks.$inferInsert> = {};
  if (isChangingGrimoire) {
    relocated.taskNumber = null;
    if (from === "task" && to === "task") {
      relocated.taskNumber = await reserveTaskNumbers(tx, questId, 1);
    }
    await moveItemHistory(tx, { source, destination: questId }, [
      { id, taskNumber: relocated.taskNumber },
    ]);
  }
  await tx
    .update(tasks)
    .set({
      ...relocated,
      ...(isChangingGrimoire && { movedAt: sql`now()` }),
      questId,
      listId: destination,
      position: await insertionPosition(tx, user, destination, before),
    })
    .where(and(eq(tasks.id, id), taskOpenTo(user)));
  if (shouldConvertAfterMove) {
    await convertTasks(tx, { user, questId }, [row], { from, to });
  }
  return savePassageVersion(tx, user, [listId, destination]);
}

export { moveItem, placeItem };
