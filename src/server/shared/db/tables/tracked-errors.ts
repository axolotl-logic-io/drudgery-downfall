import { index, integer, jsonb, snakeCase, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { goals } from "./goals.ts";
import { users } from "./users.ts";

const errorGroups = snakeCase.table(
  "error_groups",
  {
    id: uuid().primaryKey().defaultRandom(),
    fingerprint: text().notNull().unique(),
    source: text().notNull(),
    name: text().notNull(),
    operation: text(),
    message: text().notNull(),
    firstSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("error_groups_first_seen_at_idx").on(table.firstSeenAt),
    index("error_groups_last_seen_at_idx").on(table.lastSeenAt),
  ],
);

// user_id is empty only when nobody was signed in.
const errorEvents = snakeCase.table(
  "error_events",
  {
    id: uuid().primaryKey().defaultRandom(),
    groupId: uuid()
      .notNull()
      .references(() => errorGroups.id, { onDelete: "cascade" }),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    userId: uuid()
      .$type<UserId>()
      .references(() => users.id, { onDelete: "cascade" }),
    goalId: uuid()
      .$type<GoalId>()
      .references(() => goals.id, { onDelete: "set null" }),
    pageLoadId: uuid(),
    route: text(),
    digest: text(),
    release: text(),
    browser: text(),
    device: text(),
    count: integer().notNull().default(1),
    stack: text(),
    details: jsonb(),
    breadcrumbs: jsonb(),
  },
  (table) => [
    index("error_events_at_idx").on(table.at),
    index("error_events_user_id_at_idx").on(table.userId, table.at),
    index("error_events_group_id_at_idx").on(table.groupId, table.at),
    index("error_events_goal_id_idx").on(table.goalId),
  ],
);

export { errorEvents, errorGroups };
