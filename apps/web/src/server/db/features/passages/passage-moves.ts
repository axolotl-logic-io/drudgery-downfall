import {
  and,
  asc,
  desc,
  eq,
  gt,
  gte,
  inArray,
  type SQL,
  sql,
} from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { TaskId } from "@/domain/passages/task.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { TASK_COLUMNS } from "@/server/db/shared/grimoire-today.ts";
import type { PassageAddress } from "@/server/db/shared/grimoire-write-lock.ts";
import { integersById } from "@/server/db/shared/integers-by-id.ts";
import { taskOpenTo } from "@/server/db/shared/owner-scope.ts";
import { events } from "@/server/db/tables/events.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { tasks } from "@/server/db/tables/passages.ts";
import { tallyDays } from "@/server/db/tables/tallies.ts";
import { users } from "@/server/db/tables/users.ts";

type SplitPart = Omit<typeof tasks.$inferInsert, "position">;
type Row = typeof tasks.$inferSelect;
type PassagePosition = Pick<Row, "listId" | "position">;

function passageScope(user: UserId, listId: string): ReturnType<typeof and> {
  return and(eq(tasks.listId, listId), taskOpenTo(user));
}

// Locks the list's items, or only the one, and answers them in order. The
// caller holds the quest's lock.
async function lockItems(
  tx: Transaction,
  user: UserId,
  { questId, listId }: PassageAddress,
  id?: TaskId,
): Promise<Row[]> {
  let item: SQL | undefined;
  if (id !== undefined) {
    item = eq(tasks.id, id);
  }
  return await tx
    .select(TASK_COLUMNS)
    .from(tasks)
    .where(and(passageScope(user, listId), eq(tasks.questId, questId), item))
    .orderBy(asc(tasks.position), asc(tasks.id))
    .for("update");
}

// The id of the item after the position in its list, or null, as a subquery.
function nextItem(user: UserId, { listId, position }: PassagePosition): SQL {
  return sql`${new QueryBuilder()
    .select({ id: tasks.id })
    .from(tasks)
    .where(and(passageScope(user, listId), gt(tasks.position, position)))
    .orderBy(asc(tasks.position), asc(tasks.id))
    .limit(1)}`;
}

// Inserts before the saved neighbour if it is still in the list, or at
// the end. Callers hold the quest lock while they make room and write.
async function insertionPosition(
  tx: Transaction,
  user: UserId,
  listId: string,
  neighbour?: TaskId,
): Promise<number> {
  const scope = passageScope(user, listId);
  if (neighbour !== undefined) {
    const [anchor] = await tx
      .select({ position: tasks.position })
      .from(tasks)
      .where(and(scope, eq(tasks.id, neighbour)));
    if (anchor !== undefined) {
      await tx
        .update(tasks)
        .set({ position: sql`${tasks.position} + 1` })
        .where(and(scope, gte(tasks.position, anchor.position)));
      return anchor.position;
    }
  }
  const [last] = await tx
    .select({ position: tasks.position })
    .from(tasks)
    .where(scope)
    .orderBy(desc(tasks.position))
    .limit(1);
  return (last?.position ?? -1) + 1;
}

// Both a new split and Redo insert consecutive parts after the first one.
async function insertSplitParts(
  tx: Transaction,
  user: UserId,
  { listId, position }: PassagePosition,
  parts: readonly SplitPart[],
): Promise<Row[]> {
  await tx
    .update(tasks)
    .set({ position: sql`${tasks.position} + ${parts.length}::integer` })
    .where(and(passageScope(user, listId), gt(tasks.position, position)));
  const added = await tx
    .insert(tasks)
    .values(
      parts.map((part, offset) => ({
        ...part,
        position: position + 1 + offset,
      })),
    )
    .returning();
  return added.sort((a, b) => a.position - b.position);
}

async function reserveTaskNumbers(
  tx: Transaction,
  questId: GrimoireId,
  count: number,
): Promise<number> {
  const [quest] = await tx
    .update(quests)
    .set({ nextTaskNumber: sql`${quests.nextTaskNumber} + ${count}` })
    .where(eq(quests.id, questId))
    .returning({ next: quests.nextTaskNumber });
  if (quest === undefined) {
    throw new Error("The locked quest is missing");
  }
  return quest.next - count;
}

interface MovingItem {
  readonly id: string;
  // Its number in the destination, or null when it has none there.
  readonly taskNumber: number | null;
}

// Moves the items' tallies and check-offs to the destination, under their
// numbers there. Call it before the items move, while they still have the
// numbers their check-offs were saved under. Check-offs keep their owner and
// times. Their calendar dates serve the moved task's streak, while fight
// replay uses where they were earned.
async function moveItemHistory(
  tx: Transaction,
  {
    source,
    destination,
  }: { readonly source: GrimoireId; readonly destination: GrimoireId },
  items: readonly MovingItem[],
): Promise<void> {
  if (items.length === 0) {
    return;
  }
  await tx
    .update(tallyDays)
    .set({ questId: destination })
    .where(
      and(
        eq(tallyDays.questId, source),
        inArray(
          tallyDays.listItemId,
          items.map(({ id }) => id),
        ),
      ),
    );
  const numbered = items.filter(({ taskNumber }) => taskNumber !== null);
  if (numbered.length === 0) {
    return;
  }
  const numbers = integersById(
    tasks.id,
    numbered.map(({ id, taskNumber }) => [id, taskNumber]),
  );
  const zone = tx
    .select({ zone: users.timeZone })
    .from(quests)
    .innerJoin(users, eq(quests.userId, users.id))
    .where(eq(quests.id, source));
  await tx
    .update(events)
    .set({
      questId: destination,
      source: sql`(${numbers})::text`,
      earnedQuestId: sql`case when ${events.earnedSource} is null then ${events.questId} else ${events.earnedQuestId} end`,
      earnedSource: sql`coalesce(${events.earnedSource}, ${events.source})`,
      checkOffDay: sql`coalesce(${events.checkOffDay}, (${events.gainedAt} at time zone (${zone}))::date)`,
    })
    .from(tasks)
    .where(
      and(
        eq(tasks.questId, source),
        inArray(
          tasks.id,
          numbered.map(({ id }) => id),
        ),
        eq(events.questId, source),
        eq(events.event, "checking-off"),
        eq(events.source, sql`${tasks.taskNumber}::text`),
      ),
    );
}

// Moves a list's items, in order, to the destination with their history.
// Numbered ones take the destination's next task numbers.
async function moveItems(
  tx: Transaction,
  user: UserId,
  move: { readonly source: GrimoireId; readonly destination: GrimoireId },
  {
    ids,
    areNumbered,
  }: { readonly ids: readonly string[]; readonly areNumbered: boolean },
): Promise<void> {
  if (ids.length === 0) {
    return;
  }
  const { destination } = move;
  let items = ids.map((id): { id: string; taskNumber: number | null } => ({
    id,
    taskNumber: null,
  }));
  let numbers: SQL | null = null;
  if (areNumbered) {
    const first = await reserveTaskNumbers(tx, destination, ids.length);
    items = ids.map((id, index) => ({ id, taskNumber: first + index }));
    numbers = integersById(
      tasks.id,
      items.map(({ id, taskNumber }) => [id, taskNumber]),
    );
  }
  await moveItemHistory(tx, move, items);
  await tx
    .update(tasks)
    .set({ questId: destination, taskNumber: numbers, movedAt: sql`now()` })
    .where(and(inArray(tasks.id, [...ids]), taskOpenTo(user)));
}

export {
  insertionPosition,
  insertSplitParts,
  lockItems,
  moveItemHistory,
  moveItems,
  nextItem,
  reserveTaskNumbers,
};
