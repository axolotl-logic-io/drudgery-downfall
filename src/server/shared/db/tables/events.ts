import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { isOneOf } from "@/server/shared/db/one-of.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";
import { grimoires } from "./grimoires.ts";
import { skirmishes } from "./skirmishes.ts";
import { users } from "./users.ts";

// The database doesn't check event, so an older build can run beside a newer
// one. Reads skip a kind they don't know.
const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    event: text("event").notNull(),
    grimoireId: uuid("grimoire_id")
      .$type<GrimoireId>()
      .references(() => grimoires.id, { onDelete: "set null" }),
    source: text("source").notNull(),
    earnedGrimoireId: uuid("earned_grimoire_id")
      .$type<GrimoireId>()
      .references(() => grimoires.id, { onDelete: "set null" }),
    earnedSource: text("earned_source"),
    checkOffDay: date("check_off_day", { mode: "string" }),
    checkOffCadence: text("check_off_cadence", {
      enum: CADENCES,
    }),
    gold: integer("gold").notNull().default(0),
    /** The skirmish whose monster this check-off hit. */
    skirmishId: uuid("skirmish_id")
      .$type<SkirmishId>()
      .references(() => skirmishes.id, { onDelete: "set null" }),
    gainedAt: timestamp("gained_at", { withTimezone: true }).notNull().defaultNow(),
    recordedAt: timestamp("recorded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("events_user_id_event_idx").on(table.userId, table.event),
    index("events_grimoire_id_event_source_idx").on(table.grimoireId, table.event, table.source),
    index("events_skirmish_id_idx")
      .on(table.skirmishId)
      .where(sql`${table.skirmishId} is not null`),
    check(
      "events_check_off_cadence_valid",
      sql`${table.checkOffCadence} is null or ${isOneOf(table.checkOffCadence, CADENCES)}`,
    ),
  ],
);

// What check-offs restored before potions replaced them. Nothing adds to it.
const sharedHealing = pgTable(
  "shared_healing",
  {
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid("event_id")
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("shared_healing_user_id_event_id_idx").on(table.userId, table.eventId),
    index("shared_healing_event_id_idx").on(table.eventId),
  ],
);

export { events, sharedHealing };
