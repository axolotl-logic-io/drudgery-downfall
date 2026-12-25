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
import type { GrimoireId, UserId } from "#src/domain/shared/ids.ts";
import { grimoires } from "./grimoires.ts";
import { users } from "./users.ts";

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
