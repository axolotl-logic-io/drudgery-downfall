import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { isOneOf } from "@/server/shared/db/one-of.ts";
import { GOAL_NAME_MAX, MOTIVATION_MAX, STORED_GOAL_STATUSES } from "@/shared/constants/goals.ts";
import { users } from "./users.ts";

const goals = pgTable(
  "goals",
  {
    id: uuid("id").$type<GoalId>().primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    motivation: text("starting_context"),
    status: text("status", { enum: STORED_GOAL_STATUSES }).notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    nextTaskNumber: integer("next_task_number").notNull().default(1),
  },
  (table) => [
    index("goals_user_id_idx").on(table.userId),
    check(
      "goals_name_valid",
      sql`${table.name} = btrim(${table.name}) and char_length(${table.name}) between 1 and ${GOAL_NAME_MAX} and ${table.name} !~ U&'[\\0001-\\001F\\007F-\\009F\\2028\\2029]'`.inlineParams(),
    ),
    check(
      "goals_starting_context_valid",
      sql`${table.motivation} is null or char_length(${table.motivation}) <= ${MOTIVATION_MAX}`.inlineParams(),
    ),
    check("goals_status_valid", isOneOf(table.status, STORED_GOAL_STATUSES)),
  ],
);

export { goals };
