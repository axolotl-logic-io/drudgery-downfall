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
  uuid,
} from "drizzle-orm/pg-core";

// One row per account, and Better Auth's user model
// (src/server/auth/better-auth.ts). The email is stored normalized (trimmed
// and lower-cased; see src/shared/domain/accounts/email.ts), so each address
// has one account however it was typed.
// The name is trimmed and is null when the user has given none.
// account_state is "invited" until the user completes sign-up with a name:
// for an account a quest invitation created, or one an emailed link just
// verified. It is "signed_up" otherwise. It says nothing about which quest
// invitations the user has accepted (quest_invitations, quest_members).
// email_verified, image and updated_at are Better Auth's. Every address
// here was verified by an emailed link or is an invitee's, so
// email_verified defaults to true. The site shows no image.
// session_epoch is no longer read: sessions are rows of sessions. Drop it
// once no live build writes it.
// time_zone is the IANA time zone the user chose at sign-up or in Settings.
// Their quests' days start at midnight there (src/server/infrastructure/db/grimoire-today.ts).
// It is UTC until they choose one.
// health_since is when the user's health started, full: when the account
// was made, or when health began for an account made before it
// (src/shared/domain/health/health.ts).
// home_pins is the user's pinned Home sections in order, each with its row
// (src/shared/domain/home/home-pins.ts). It is null until they change them.
export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull().unique(),
    sessionEpoch: integer("session_epoch").notNull().default(0),
    name: text("name"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    role: text("role").notNull().default("user"),
    accountState: text("account_state").notNull().default("signed_up"),
    timeZone: text("time_zone").notNull().default("UTC"),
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
    check("users_role_valid", sql`${table.role} in ('user', 'admin')`),
    check(
      "users_account_state_valid",
      sql`${table.accountState} in ('invited', 'signed_up')`,
    ),
    check(
      "users_email_normalized",
      sql`${table.email} = lower(btrim(${table.email})) and ${table.email} <> ''`,
    ),
    check(
      "users_name_normalized",
      sql`${table.name} is null or (${table.name} = btrim(${table.name}) and ${table.name} <> '' and char_length(${table.name}) <= 60 and ${table.name} !~ '[{}\\r\\n]')`,
    ),
  ],
);

// The emailed sign-in links of builds before Better Auth, stored as the
// SHA-256 of each link's token. No longer read or written: drop it once no
// live build uses it.
export const signInLinks = pgTable(
  "login_links",
  {
    tokenHash: text("token_hash").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("login_links_user_id_idx").on(table.userId)],
);
