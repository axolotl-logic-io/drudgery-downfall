import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { FighterId, SkirmishCode, SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { isOneLine } from "@/server/shared/db/one-line.ts";
import { SKIRMISH_OUTCOMES } from "@/shared/constants/skirmishes.ts";
import { users } from "./users.ts";

// The database doesn't check monster or outcome, so an older build can run
// beside a newer one. A skirmish outlives its host's account, so the other
// fighters keep their prizes. Only a live fight has work and break minutes.
const skirmishes = pgTable(
  "skirmishes",
  {
    id: uuid("id").$type<SkirmishId>().primaryKey().defaultRandom(),
    code: text("code").$type<SkirmishCode>().notNull().unique(),
    hostId: uuid("host_id")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
    monster: text("monster").notNull(),
    workMinutes: integer("work_minutes"),
    breakMinutes: integer("break_minutes"),
    isOpen: boolean("is_open").notNull().default(true),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    outcome: text("outcome", { enum: SKIRMISH_OUTCOMES }),
  },
  (table) => [
    check(
      "skirmishes_timer_valid",
      sql`(${table.workMinutes} is null) = (${table.breakMinutes} is null)`,
    ),
  ],
);

// The site no longer uses nicknames, but the build that is live during a release
// still reads the column. A later release must drop it, with its default.
const NICKNAME_MAX = 24;

// Someone who leaves and joins again gets a second row.
const skirmishFighters = pgTable(
  "skirmish_fighters",
  {
    id: uuid("id").$type<FighterId>().primaryKey().defaultRandom(),
    skirmishId: uuid("skirmish_id")
      .$type<SkirmishId>()
      .notNull()
      .references(() => skirmishes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    nickname: text("nickname").notNull().default("Fighter"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull(),
    leftAt: timestamp("left_at", { withTimezone: true }),
    isRemoved: boolean("is_removed").notNull().default(false),
    result: jsonb("result"),
  },
  (table) => [
    index("skirmish_fighters_user_id_joined_at_idx").on(table.userId, table.joinedAt),
    uniqueIndex("skirmish_fighters_one_open_stay_idx")
      .on(table.skirmishId, table.userId)
      .where(sql`${table.leftAt} is null`),
    check("skirmish_fighters_nickname_valid", isOneLine(table.nickname, NICKNAME_MAX)),
  ],
);

// The new words that hurt a monster. Tasks that do are events.
const skirmishWords = pgTable(
  "skirmish_words",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    skirmishId: uuid("skirmish_id")
      .$type<SkirmishId>()
      .notNull()
      .references(() => skirmishes.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    at: timestamp("at", { withTimezone: true }).notNull(),
    words: integer("words").notNull(),
  },
  (table) => [
    index("skirmish_words_skirmish_id_idx").on(table.skirmishId),
    index("skirmish_words_user_id_idx").on(table.userId),
    check("skirmish_words_valid", sql`${table.words} > 0`),
  ],
);

export { skirmishes, skirmishFighters, skirmishWords };
