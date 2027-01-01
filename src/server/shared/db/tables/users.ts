import { sql } from "drizzle-orm";
import { boolean, check, jsonb, snakeCase, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { isOneLine } from "@/server/shared/db/one-line.ts";
import { isOneOf } from "@/server/shared/db/one-of.ts";
import { ACCOUNT_STATES, DEFAULT_TIME_ZONE, USER_NAME_MAX } from "@/shared/constants/accounts.ts";

// home_pins and skirmish_pins have no type, because their shape can be older than the build that
// reads it.
const users = snakeCase.table(
  "users",
  {
    id: uuid().$type<UserId>().primaryKey().defaultRandom(),
    email: text().notNull().unique(),
    name: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    accountState: text({ enum: ACCOUNT_STATES }).notNull().default("signed_up"),
    timeZone: text().notNull().default(DEFAULT_TIME_ZONE),
    healthSince: timestamp({ withTimezone: true }).notNull().defaultNow(),
    homePins: jsonb(),
    skirmishPins: jsonb(),
    emailVerified: boolean().notNull().default(true),
    image: text(),
    isAdmin: boolean().notNull().default(false),
    isTestAccount: boolean().notNull().default(false),
    isAnalyticsOn: boolean().notNull().default(true),
    isPrioritizeOn: boolean().notNull().default(false),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    check("users_account_state_valid", isOneOf(table.accountState, ACCOUNT_STATES)),
    check(
      "users_email_normalized",
      sql`${table.email} = lower(btrim(${table.email})) and ${table.email} <> ''`,
    ),
    check(
      "users_name_valid",
      sql`${table.name} is null or (${isOneLine(table.name, USER_NAME_MAX)})`,
    ),
  ],
);

export { users };
