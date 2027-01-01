import { sql } from "drizzle-orm";
import { check, index, snakeCase, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { GoalId } from "@/domain/shared/ids.ts";
import { isOneOf } from "@/server/shared/db/one-of.ts";
import { STORED_GOAL_STATUSES } from "@/shared/constants/goals.ts";
import { goals } from "./goals.ts";

// A goal starts active when it is created, so its first row is its first
// change. Changes from before 0163 have no row.
const goalStatusChanges = snakeCase.table(
  "goal_status_changes",
  {
    id: uuid().primaryKey().defaultRandom(),
    goalId: uuid()
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    status: text({ enum: STORED_GOAL_STATUSES }).notNull(),
    changedAt: timestamp({ withTimezone: true }).notNull().default(sql`clock_timestamp()`),
  },
  (table) => [
    index("goal_status_changes_goal_id_changed_at_idx").on(table.goalId, table.changedAt),
    check("goal_status_changes_status_valid", isOneOf(table.status, STORED_GOAL_STATUSES)),
  ],
);

export { goalStatusChanges };
