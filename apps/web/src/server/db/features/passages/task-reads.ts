// The reads of a list's items.
import { and, eq } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { PASSAGE_ID, type PassageId } from "@/domain/passages/passage.ts";
import { TASK_ID, type Task } from "@/domain/passages/task.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import { secondsToMidnight } from "@/server/db/shared/grimoire-read-cache.ts";
import { TASK_COLUMNS } from "@/server/db/shared/grimoire-today.ts";
import { grimoireOpenTo, taskOpenTo } from "@/server/db/shared/owner-scope.ts";
import { keepRead } from "@/server/db/shared/read-cache.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { tasks } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";

type Row = typeof tasks.$inferSelect;

function toTask(row: Row): Task {
  return {
    id: TASK_ID.parse(row.id),
    text: row.text,
    taskNumber: row.taskNumber,
    checkedOff: row.checkedOff,
    recurring: row.recurring,
    cadence: row.cadence,
    createdAt: row.createdAt,
  };
}

// The items of the quest, or of only one of its lists, in their saved order
// and as they count now, by the database's clock. Keeps the read in progress
// until the quest's next midnight. The query starts from the quest, so one
// without items still gives a row to take that midnight from.
async function keptRows(
  user: UserId,
  questId: GrimoireId,
  listId?: PassageId,
): Promise<Row[]> {
  let list: ReturnType<typeof eq> | undefined;
  if (listId !== undefined) {
    list = eq(tasks.listId, listId);
  }
  const rows = await getDb()
    .select({
      secondsLeft: secondsToMidnight(databaseInstant(), users.timeZone),
      task: TASK_COLUMNS,
    })
    .from(quests)
    .innerJoin(users, eq(users.id, quests.userId))
    .leftJoin(tasks, and(eq(tasks.questId, quests.id), list, taskOpenTo(user)))
    .where(and(eq(quests.id, questId), grimoireOpenTo(user)))
    .orderBy(tasks.position, tasks.id);
  // A quest not open to user gives no row, and is kept until their account
  // changes, as any read is.
  keepRead(user, [questId], rows[0]?.secondsLeft);
  return rows.flatMap(({ task }) => task ?? []);
}

// The list's items now, for the quest's page.
async function readTasksNow(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<Task[]> {
  "use cache";
  return await withAppErrors("readTasksNow", async () => {
    const rows = await keptRows(user, questId, listId);
    return rows.map(toTask);
  });
}

// The items of every list of the quest that has any, by list, as
// readTasksNow gives each list's.
async function readGrimoireTasks(
  user: UserId,
  questId: GrimoireId,
): Promise<ReadonlyMap<PassageId, Task[]>> {
  "use cache";
  return await withAppErrors("readGrimoireTasks", async () => {
    const rows = await keptRows(user, questId);
    return new Map(
      Array.from(
        Map.groupBy(rows, ({ listId }) => listId),
        ([listId, items]) => [PASSAGE_ID.parse(listId), items.map(toTask)],
      ),
    );
  });
}

export { readGrimoireTasks, readTasksNow, toTask };
