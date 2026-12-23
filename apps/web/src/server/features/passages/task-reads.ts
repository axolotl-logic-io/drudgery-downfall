// A list's items, for a page to read with the rest of itself.
import { and, eq, type SQL } from "drizzle-orm";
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

const TASKS: z.ZodType<readonly Task[]> = z.array(
  z.object({
    id: TASK_ID,
    text: z.string(),
    taskNumber: z.number().nullable(),
    checkedOff: z.boolean(),
    recurring: z.boolean(),
    cadence: z.enum(CADENCES),
    createdAt: JSON_INSTANT,
  }),
);

function toTask(row: typeof tasks.$inferSelect): Task {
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

// The items of a query's `lists` row as one JSON column, in their saved order
// and as they count now, by the database's clock. toTasks parses the column.
// A check-off depends on the quest's date, so keep the read until the
// quest's next midnight.
function tasksColumn(user: UserId): SQL<unknown> {
  return jsonRows(
    new QueryBuilder()
      .select(
        namedColumns({
          id: tasks.id,
          text: tasks.text,
          taskNumber: tasks.taskNumber,
          checkedOff: CHECKED_OFF_NOW,
          recurring: tasks.recurring,
          cadence: tasks.cadence,
          createdAt: tasks.createdAt,
        }),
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

export { tasksColumn, toTask, toTasks };
