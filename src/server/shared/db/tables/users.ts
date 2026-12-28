import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import type { UserId } from "#src/domain/shared/ids.ts";
import { isOneLine } from "#src/server/shared/db/one-line.ts";
import { isOneOf } from "#src/server/shared/db/one-of.ts";
import {
  ACCOUNT_STATES,
  DEFAULT_TIME_ZONE,
  USER_NAME_MAX,
} from "#src/shared/constants/accounts.ts";

// home_pins has no type, because its shape can be older than the build that
// reads it.
const users = pgTable(
  "users",
  {
    id: uuid("id").$type<UserId>().primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    name: text("name"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    accountState: text("account_state", { enum: ACCOUNT_STATES })
      .notNull()
      .default("signed_up"),
    timeZone: text("time_zone").notNull().default(DEFAULT_TIME_ZONE),
    healthSince: timestamp("health_since", { withTimezone: true })
      .notNull()
      .defaultNow(),
    homePins: jsonb("home_pins"),
    emailVerified: boolean("email_verified").notNull().default(true),
    image: text("image"),
    isAdmin: boolean("is_admin").notNull().default(false),
    isTestAccount: boolean("is_test_account").notNull().default(false),
    isAnalyticsOn: boolean("is_analytics_on").notNull().default(true),
    isPrioritizeOn: boolean("is_prioritize_on").notNull().default(false),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "users_account_state_valid",
      isOneOf(table.accountState, ACCOUNT_STATES),
    ),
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
