import { date, index, pgTable, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { TaskId } from "#src/domain/features/passages/task.ts";
import type { UserId } from "#src/domain/shared/ids.ts";
import { tasks } from "./passages.ts";
import { users } from "./users.ts";

const taskSnoozes = pgTable(
  "task_snoozes",
  {
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: uuid("task_id")
      .$type<TaskId>()
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    snoozedOn: date("snoozed_on", { mode: "string" }).notNull(),
  },
  (table) => [
    uniqueIndex("task_snoozes_user_id_task_id_idx").on(
      table.userId,
      table.taskId,
    ),
    index("task_snoozes_task_id_idx").on(table.taskId),
  ],
);

export { taskSnoozes };
