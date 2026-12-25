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
// drizzle-kit loads this file and can't read @/, so it imports with #src/.
import { CADENCES } from "#src/constants/features/streaks/streaks.ts";
import type { GrimoireId, UserId } from "#src/domain/shared/ids.ts";
import { isOneOf } from "#src/server/shared/db/one-of.ts";
import { grimoires } from "./grimoires.ts";
import { users } from "./users.ts";

// Each row records an event for its acting user. Deleting or restoring a
// grimoire keeps its historical experience. Unchecking a task takes back the
// newest event for its source, but nothing of a fight that has ended.
// gained_at is when the event counts:
// for a check-off, a moment in the period it checks the task off for.
// recorded_at is when the user did it, later than gained_at for a
// check-off made from Home's recurring task grids for an earlier period
// (src/rules/features/health/replay-timeline.ts).
// The database checks check_off_cadence but not event. event has no list of
// values here on purpose: a read skips a kind it doesn't know, so an older
// build can run beside a newer one.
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
    // A moved check-off still counts where it was earned for fight replay.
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

// Recipients other than the check-off's author. Membership at check-off
// time determines who heals, and unchecking deletes the healing with its event.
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
