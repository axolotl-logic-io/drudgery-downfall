import { date, index, pgTable, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { TaskId } from "../../../../domain/features/passages/task.ts";
import type { UserId } from "../../../../domain/shared/ids.ts";
import { tasks } from "./passages.ts";
import { users } from "./users.ts";

// The tasks each user snoozed, which hides a task from their own Inbox and
// changes nothing else. snoozed_on is the date in the task's grimoire when they
// snoozed it. The snooze counts only on that date, so midnight there ends it
// and nothing has to remove the row.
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
