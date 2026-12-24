import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
// drizzle-kit loads this file and can't read @/, so it imports with #src/.
import {
  ACCOUNT_STATES,
  DEFAULT_TIME_ZONE,
  USER_NAME_MAX,
  USER_ROLES,
} from "#src/constants/features/accounts/accounts.ts";
import type { UserId } from "#src/domain/shared/ids.ts";
import { isOneOf } from "#src/server/shared/db/one-of.ts";

// One row per account, and Better Auth's user model
// (src/server/features/accounts/better-auth.ts). The email is stored normalized
// (trimmed and lower-cased; see src/server/features/accounts/email.ts), so each
// address has one account however it was typed.
// The name is trimmed and is null when the user has given none. Its two checks
// are a little looser than the code's
// (src/server/features/accounts/user-name.ts): they count code points where the
// code counts UTF-16 units.
// account_state is "invited" until the user completes sign-up with a name:
// for an account a grimoire invitation created, or one an emailed link just
// verified. It is "signed_up" otherwise. It says nothing about which grimoire
// invitations the user has accepted (grimoire_invitations, grimoire_members).
// email_verified, image and updated_at are Better Auth's. Every address here
// was verified by an emailed link or is an invitee's, so email_verified
// defaults to true. The site shows no image.
// session_epoch is no longer read: sessions are rows of sessions. Drop it
// once no live build writes it.
// time_zone is the IANA time zone the user chose at sign-up or in Settings.
// Their grimoires' days start at midnight there
// (src/server/shared/db/grimoire-today.ts). It is UTC until they choose one.
// health_since is when the user's health started, full: when the account was
// made, or when health began for an account made before it
// (src/rules/features/health/health.ts).
// home_pins is the user's pinned Home widgets in order, each with its row
// (src/domain/features/home/home-pins.ts). It is null until they change them.
// The column has no type, because its shape can be older than the build that
// reads it: the read checks it and shows no pins when it doesn't fit.
const users = pgTable(
  "users",
  {
    id: uuid("id").$type<UserId>().primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    sessionEpoch: integer("session_epoch").notNull().default(0),
    name: text("name"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    role: text("role", { enum: USER_ROLES }).notNull().default("user"),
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
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check("users_role_valid", isOneOf(table.role, USER_ROLES)),
    check(
      "users_account_state_valid",
      isOneOf(table.accountState, ACCOUNT_STATES),
    ),
    check(
      "users_email_normalized",
      sql`${table.email} = lower(btrim(${table.email})) and ${table.email} <> ''`,
    ),
    check(
      "users_name_normalized",
      sql`${table.name} is null or (${table.name} = btrim(${table.name}) and ${table.name} <> '' and char_length(${table.name}) <= ${USER_NAME_MAX} and ${table.name} !~ '[{}\\r\\n]')`.inlineParams(),
    ),
    check(
      "users_name_line_breaks_valid",
      sql`${table.name} is null or ${table.name} !~ U&'[\\2028\\2029]'`,
    ),
  ],
);

export { users };
