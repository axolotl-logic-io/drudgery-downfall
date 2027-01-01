import { date, index, snakeCase, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { tasks } from "./passages.ts";
import { users } from "./users.ts";

const taskSnoozes = snakeCase.table(
  "task_snoozes",
  {
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    taskId: uuid()
      .$type<TaskId>()
      .notNull()
      .references(() => tasks.id, { onDelete: "cascade" }),
    snoozedOn: date({ mode: "string" }).notNull(),
  },
  (table) => [
    uniqueIndex("task_snoozes_user_id_task_id_idx").on(table.userId, table.taskId),
    index("task_snoozes_task_id_idx").on(table.taskId),
  ],
);

export { taskSnoozes };
