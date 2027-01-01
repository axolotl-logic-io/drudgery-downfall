import { date, index, numeric, snakeCase, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { AMOUNT_DECIMAL_PLACES, AMOUNT_WHOLE_DIGITS } from "@/shared/constants/tallies.ts";
import { goals } from "./goals.ts";

// task_id has no foreign key, so undoing a tally's removal brings its days
// back.
const tallyDays = snakeCase.table(
  "tally_days",
  {
    goalId: uuid()
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    taskId: uuid().$type<TaskId>().notNull(),
    localDate: date({ mode: "string" }).notNull(),
    total: numeric({
      precision: AMOUNT_WHOLE_DIGITS + AMOUNT_DECIMAL_PLACES,
      scale: AMOUNT_DECIMAL_PLACES,
    }).notNull(),
  },
  (table) => [
    uniqueIndex("tally_days_task_id_local_date_idx").on(table.taskId, table.localDate),
    index("tally_days_goal_id_idx").on(table.goalId),
  ],
);

export { tallyDays };
