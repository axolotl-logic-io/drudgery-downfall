import {
  doublePrecision,
  index,
  integer,
  snakeCase,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { goals } from "./goals.ts";
import { passages } from "./passages.ts";
import { skirmishes } from "./skirmishes.ts";
import { users } from "./users.ts";

// The database doesn't check names, such as an action or a monster, so an old
// build can run beside a new one.
const actionEvents = snakeCase.table(
  "action_events",
  {
    id: uuid().primaryKey().defaultRandom(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    goalId: uuid()
      .$type<GoalId>()
      .references(() => goals.id, { onDelete: "set null" }),
    passageId: uuid()
      .$type<PassageId>()
      .references(() => passages.id, { onDelete: "set null" }),
    source: text().notNull(),
    action: text().notNull(),
    outcome: text().notNull(),
    reason: text(),
    count: integer().notNull().default(1),
    durationMs: integer(),
    release: text(),
    combineKey: text().unique(),
    fightId: uuid()
      .$type<SkirmishId>()
      .references(() => skirmishes.id, { onDelete: "set null" }),
    monster: text(),
    monsterHealth: doublePrecision(),
    playerHealth: doublePrecision(),
    fightState: text(),
    fightEndedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    index("action_events_at_idx").on(table.at),
    index("action_events_user_id_at_idx").on(table.userId, table.at),
    index("action_events_goal_id_idx").on(table.goalId),
    index("action_events_passage_id_idx").on(table.passageId),
    index("action_events_fight_id_idx").on(table.fightId),
  ],
);

const pageViews = snakeCase.table(
  "page_views",
  {
    id: uuid().primaryKey().defaultRandom(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    pageLoadId: uuid().notNull(),
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    goalId: uuid()
      .$type<GoalId>()
      .references(() => goals.id, { onDelete: "set null" }),
    route: text().notNull(),
    device: text().notNull(),
    release: text(),
    fightId: uuid()
      .$type<SkirmishId>()
      .references(() => skirmishes.id, { onDelete: "set null" }),
    monster: text(),
    monsterHealth: doublePrecision(),
    playerHealth: doublePrecision(),
    fightState: text(),
    fightEndedAt: timestamp({ withTimezone: true }),
  },
  (table) => [
    index("page_views_at_idx").on(table.at),
    index("page_views_user_id_at_idx").on(table.userId, table.at),
    index("page_views_goal_id_idx").on(table.goalId),
    index("page_views_fight_id_idx").on(table.fightId),
  ],
);

const pageSpeeds = snakeCase.table(
  "page_speeds",
  {
    id: uuid().primaryKey().defaultRandom(),
    at: timestamp({ withTimezone: true }).notNull().defaultNow(),
    pageLoadId: uuid().notNull(),
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    route: text().notNull(),
    device: text().notNull(),
    release: text(),
    metric: text().notNull(),
    value: doublePrecision().notNull(),
  },
  (table) => [
    // A browser reports some measurements more than once. The last one counts.
    unique("page_speeds_user_id_page_load_id_metric_unique").on(
      table.userId,
      table.pageLoadId,
      table.metric,
    ),
    index("page_speeds_at_idx").on(table.at),
    index("page_speeds_user_id_at_idx").on(table.userId, table.at),
  ],
);

export { actionEvents, pageSpeeds, pageViews };
