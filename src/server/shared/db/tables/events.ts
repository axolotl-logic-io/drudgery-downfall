import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { CADENCES } from "#src/constants/features/streaks/streaks.ts";
import type { GrimoireId, UserId } from "#src/domain/shared/ids.ts";
import { isOneOf } from "#src/server/shared/db/one-of.ts";
import { grimoires } from "./grimoires.ts";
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
    gainedAt: timestamp("gained_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    recordedAt: timestamp("recorded_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("events_user_id_event_idx").on(table.userId, table.event),
    index("events_grimoire_id_event_source_idx").on(
      table.grimoireId,
      table.event,
      table.source,
    ),
    check(
      "events_check_off_cadence_valid",
      sql`${table.checkOffCadence} is null or ${isOneOf(table.checkOffCadence, CADENCES)}`,
    ),
  ],
);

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
    uniqueIndex("shared_healing_user_id_event_id_idx").on(
      table.userId,
      table.eventId,
    ),
    index("shared_healing_event_id_idx").on(table.eventId),
  ],
);

export { events, sharedHealing };
