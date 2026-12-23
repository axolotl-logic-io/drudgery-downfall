// A list's items, for a page to read with the rest of itself.
import { and, eq, type SQL, type SQLWrapper } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { z } from "zod";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import { TASK_ID, type Task } from "@/domain/features/passages/task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/grimoire-today.ts";
import { namedColumns } from "@/server/shared/db/json-columns.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import { taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";

// An item in Postgres's JSON, and the columns that a query reads for it. Each
// query adds checkedOff as it counts on some date.
const TASK_ROW = z.object({
  id: TASK_ID,
  text: z.string(),
  taskNumber: z.number().nullable(),
  checkedOff: z.boolean(),
  recurring: z.boolean(),
  cadence: z.enum(CADENCES),
  createdAt: JSON_INSTANT,
});
const TASK_ROW_COLUMNS: Readonly<Record<string, SQLWrapper>> = {
  id: tasks.id,
  text: tasks.text,
  taskNumber: tasks.taskNumber,
  recurring: tasks.recurring,
  cadence: tasks.cadence,
  createdAt: tasks.createdAt,
};
const TASKS = z.array(TASK_ROW);

function toTask(row: typeof tasks.$inferSelect): Task {
  return {
    id: row.id,
    text: row.text,
    taskNumber: row.taskNumber,
    checkedOff: row.checkedOff,
    recurring: row.recurring,
    cadence: row.cadence,
    createdAt: row.createdAt,
  };
}

// The items of a query's `lists` row as one JSON column, in their saved order
// and as they count now, by the database's clock. toTasks parses the column.
// A check-off depends on the quest's date, so keep the read until the
// quest's next midnight.
function tasksColumn(user: UserId): SQL<unknown> {
  return jsonRows(
    new QueryBuilder()
      .select(
        namedColumns({ ...TASK_ROW_COLUMNS, checkedOff: CHECKED_OFF_NOW }),
      )
      .from(tasks)
      .where(
        and(
          eq(tasks.listId, passages.id),
          eq(tasks.questId, passages.questId),
          taskOpenTo(user),
        ),
      )
      .orderBy(tasks.position, tasks.id),
  );
}

function toTasks(column: unknown): readonly Task[] {
  return TASKS.parse(column);
}

export { TASK_ROW, TASK_ROW_COLUMNS, tasksColumn, toTask, toTasks };
