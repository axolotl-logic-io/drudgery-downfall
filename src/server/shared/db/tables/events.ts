import { sql } from "drizzle-orm";
import {
  check,
  date,
  index,
  integer,
  snakeCase,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { isOneOf } from "@/server/shared/db/one-of.ts";
import { CADENCES } from "@/shared/constants/streaks.ts";
import { goals } from "./goals.ts";
import { skirmishes } from "./skirmishes.ts";
import { users } from "./users.ts";

// The database doesn't check event, so an older build can run beside a newer
// one. Reads skip a kind they don't know.
const events = snakeCase.table(
  "events",
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    event: text().notNull(),
    goalId: uuid()
      .$type<GoalId>()
      .references(() => goals.id, { onDelete: "set null" }),
    source: text().notNull(),
    earnedGoalId: uuid()
      .$type<GoalId>()
      .references(() => goals.id, { onDelete: "set null" }),
    earnedSource: text(),
    checkOffDay: date({ mode: "string" }),
    checkOffCadence: text({
      enum: CADENCES,
    }),
    gold: integer().notNull().default(0),
    /** The skirmish whose monster this check-off hit. */
    skirmishId: uuid()
      .$type<SkirmishId>()
      .references(() => skirmishes.id, { onDelete: "set null" }),
    gainedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    recordedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("events_user_id_event_idx").on(table.userId, table.event),
    index("events_goal_id_event_source_idx").on(table.goalId, table.event, table.source),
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
const sharedHealing = snakeCase.table(
  "shared_healing",
  {
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventId: uuid()
      .notNull()
      .references(() => events.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("shared_healing_user_id_event_id_idx").on(table.userId, table.eventId),
    index("shared_healing_event_id_idx").on(table.eventId),
  ],
);

export { events, sharedHealing };
