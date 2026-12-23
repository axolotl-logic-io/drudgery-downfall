import { sql } from "drizzle-orm";
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
// Relative imports: drizzle-kit loads this file without the @/ alias.
import type { GrimoireId, UserId } from "../../../../domain/shared/ids.ts";
import { grimoires } from "./grimoires.ts";
import { users } from "./users.ts";

// A grimoire's accepted members: users other than its owner who accepted an
// invitation to it. Membership opens the grimoire to them
// (src/server/shared/db/owner-scope.ts). Removing a member deletes the row and
// leaves what they wrote in the grimoire. A row goes with its grimoire or its
// user.
const grimoireMembers = pgTable(
  "grimoire_members",
  {
    grimoireId: uuid("grimoire_id")
      .$type<GrimoireId>()
      .notNull()
      .references(() => grimoires.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("grimoire_members_grimoire_id_user_id_idx").on(
      table.grimoireId,
      table.userId,
    ),
    index("grimoire_members_user_id_idx").on(table.userId),
  ],
);

// Pending grimoire invitations: one per grimoire and invitee, until the invitee
// accepts or declines it, or someone the grimoire is open to withdraws it.
// Accepting deletes the row and adds a grimoire_members row, so a pending
// invitation never opens the grimoire. The emailed acceptance link holds a
// token whose SHA-256 is token_hash; it works until link_expires_at. A fresh
// invitation replaces the token, and signing out everywhere clears it, leaving
// the invitation pending without a working link. The inviter is kept for the
// invitee to see, and cleared if their account goes.
const grimoireInvitations = pgTable(
  "grimoire_invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    grimoireId: uuid("grimoire_id")
      .$type<GrimoireId>()
      .notNull()
      .references(() => grimoires.id, { onDelete: "cascade" }),
    inviteeId: uuid("invitee_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    inviterId: uuid("inviter_id")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
    tokenHash: text("token_hash").unique(),
    linkExpiresAt: timestamp("link_expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("grimoire_invitations_grimoire_id_invitee_id_idx").on(
      table.grimoireId,
      table.inviteeId,
    ),
    index("grimoire_invitations_invitee_id_idx").on(table.inviteeId),
    check(
      "grimoire_invitations_link_complete",
      sql`(${table.tokenHash} is null) = (${table.linkExpiresAt} is null)`,
    ),
  ],
);

export { grimoireInvitations, grimoireMembers };
