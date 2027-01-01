import {
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { grimoires } from "./grimoires.ts";
import { passages } from "./passages.ts";
import { skirmishes } from "./skirmishes.ts";
import { users } from "./users.ts";

// The database doesn't check names, such as an action or a monster, so an old
// build can run beside a new one.
const actionEvents = pgTable(
  "action_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    lastAt: timestamp("last_at", { withTimezone: true }).notNull().defaultNow(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    grimoireId: uuid("grimoire_id")
      .$type<GrimoireId>()
      .references(() => grimoires.id, { onDelete: "set null" }),
    passageId: uuid("passage_id")
      .$type<PassageId>()
      .references(() => passages.id, { onDelete: "set null" }),
    source: text("source").notNull(),
    action: text("action").notNull(),
    outcome: text("outcome").notNull(),
    reason: text("reason"),
    count: integer("count").notNull().default(1),
    durationMs: integer("duration_ms"),
    release: text("release"),
    combineKey: text("combine_key").unique(),
    fightId: uuid("fight_id")
      .$type<SkirmishId>()
      .references(() => skirmishes.id, { onDelete: "set null" }),
    monster: text("monster"),
    monsterHealth: doublePrecision("monster_health"),
    playerHealth: doublePrecision("player_health"),
    fightState: text("fight_state"),
    fightEndedAt: timestamp("fight_ended_at", { withTimezone: true }),
  },
  (table) => [
    index("action_events_at_idx").on(table.at),
    index("action_events_user_id_at_idx").on(table.userId, table.at),
    index("action_events_grimoire_id_idx").on(table.grimoireId),
    index("action_events_passage_id_idx").on(table.passageId),
    index("action_events_fight_id_idx").on(table.fightId),
  ],
);

const pageViews = pgTable(
  "page_views",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    pageLoadId: uuid("page_load_id").notNull(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    grimoireId: uuid("grimoire_id")
      .$type<GrimoireId>()
      .references(() => grimoires.id, { onDelete: "set null" }),
    route: text("route").notNull(),
    device: text("device").notNull(),
    release: text("release"),
    fightId: uuid("fight_id")
      .$type<SkirmishId>()
      .references(() => skirmishes.id, { onDelete: "set null" }),
    monster: text("monster"),
    monsterHealth: doublePrecision("monster_health"),
    playerHealth: doublePrecision("player_health"),
    fightState: text("fight_state"),
    fightEndedAt: timestamp("fight_ended_at", { withTimezone: true }),
  },
  (table) => [
    index("page_views_at_idx").on(table.at),
    index("page_views_user_id_at_idx").on(table.userId, table.at),
    index("page_views_grimoire_id_idx").on(table.grimoireId),
    index("page_views_fight_id_idx").on(table.fightId),
  ],
);

const pageSpeeds = pgTable(
  "page_speeds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
    pageLoadId: uuid("page_load_id").notNull(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    route: text("route").notNull(),
    device: text("device").notNull(),
    release: text("release"),
    metric: text("metric").notNull(),
    value: doublePrecision("value").notNull(),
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
