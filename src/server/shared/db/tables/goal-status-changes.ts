import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { GoalId } from "@/domain/shared/ids.ts";
import { isOneOf } from "@/server/shared/db/one-of.ts";
import { STORED_GOAL_STATUSES } from "@/shared/constants/goals.ts";
import { goals } from "./goals.ts";

// A goal starts active when it is created, so its first row is its first
// change. Changes from before 0161 have no row.
const goalStatusChanges = pgTable(
  "goal_status_changes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    goalId: uuid("goal_id")
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    status: text("status", { enum: STORED_GOAL_STATUSES }).notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true })
      .notNull()
      .default(sql`clock_timestamp()`),
  },
  (table) => [
    index("goal_status_changes_goal_id_changed_at_idx").on(table.goalId, table.changedAt),
    check("goal_status_changes_status_valid", isOneOf(table.status, STORED_GOAL_STATUSES)),
  ],
);

export { goalStatusChanges };
