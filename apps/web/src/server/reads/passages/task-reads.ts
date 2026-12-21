// The reads of a list's items. The writes of items read them the same way,
// and lock them as they change them.
import { and, eq } from "drizzle-orm";
import { getDb, type Transaction } from "@/server/infrastructure/db/client.ts";
import { databaseNow } from "@/server/infrastructure/db/database-clock.ts";
import { keepGrimoireReadToday } from "@/server/infrastructure/db/grimoire-read-cache.ts";
import {
  type TaskColumns,
  taskColumnsAt,
} from "@/server/infrastructure/db/grimoire-today.ts";
import { taskOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { tasks } from "@/server/infrastructure/db/tables/passages.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import type { PassageId } from "@/shared/domain/passages/passage.ts";
import { TASK_ID, type TaskId } from "@/shared/domain/passages/task.ts";

type Row = typeof tasks.$inferSelect;

function toTask(row: Row): Task {
  return {
    id: TASK_ID.parse(row.id),
    text: row.text,
    taskNumber: row.taskNumber,
    checkedOff: row.checkedOff,
    recurring: row.recurring,
    cadence: row.cadence,
    day: row.day,
    createdAt: row.createdAt,
  };
}

// The list's items, with each counted checked off as the columns say, in
// their saved order; a Dates list's dates in day order before that.
function passageRows(
  tx: Transaction | ReturnType<typeof getDb>,
  user: UserId,
  {
    questId,
    listId,
    lock = false,
    itemId,
  }: {
    readonly questId: GrimoireId;
    readonly listId: PassageId;
    readonly lock?: boolean;
    readonly itemId?: TaskId | undefined;
  },
  columns: TaskColumns,
): Promise<(Row & { readonly savedCheckedOff: boolean })[]> {
  let item: ReturnType<typeof eq> | undefined;
  if (itemId !== undefined) {
    item = eq(tasks.id, itemId);
  }
  const query = tx
    .select({ ...columns, savedCheckedOff: tasks.checkedOff })
    .from(tasks)
    .where(
      and(
        eq(tasks.questId, questId),
        eq(tasks.listId, listId),
        item,
        taskOpenTo(user),
      ),
    )
    .orderBy(tasks.day, tasks.position, tasks.id);
  if (lock === true) {
    return Promise.resolve(query.for("update"));
  }
  return Promise.resolve(query);
}

// The list's items, each checked off or not at the instant now. It is read
// inside a cached read, which it keeps until the quest's next midnight.
async function readTasks(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
  now: Date,
): Promise<Task[]> {
  await keepGrimoireReadToday(user, questId);
  return await withAppErrors("readListItems", async () => {
    const rows = await passageRows(
      getDb(),
      user,
      { questId, listId },
      taskColumnsAt(now),
    );
    return rows.map(toTask);
  });
}

// The list's items now, by the database's clock, for the quest's page.
async function readTasksNow(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<Task[]> {
  "use cache";
  return await readTasks(user, questId, listId, await databaseNow());
}

export { passageRows, readTasks, readTasksNow };
