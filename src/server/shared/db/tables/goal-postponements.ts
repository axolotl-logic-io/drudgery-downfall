import { sql } from "drizzle-orm";
import { check, index, snakeCase, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { goals } from "./goals.ts";
import { users } from "./users.ts";

// Each row is a time that one person put a goal aside. The goal is postponed
// for that person while a row has no end.
const goalPostponements = snakeCase.table(
  "goal_postponements",
  {
    id: uuid().primaryKey().defaultRandom(),
    goalId: uuid()
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startedAt: timestamp({ withTimezone: true }).notNull().default(sql`clock_timestamp()`),
    endedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    uniqueIndex("goal_postponements_open_idx")
      .on(table.goalId, table.userId)
      .where(sql`${table.endedAt} is null`),
    index("goal_postponements_user_id_goal_id_idx").on(table.userId, table.goalId),
    check(
      "goal_postponements_ends_after_start",
      sql`${table.endedAt} is null or ${table.endedAt} >= ${table.startedAt}`,
    ),
  ],
);

export { goalPostponements };
