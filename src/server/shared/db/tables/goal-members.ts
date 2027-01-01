import { sql } from "drizzle-orm";
import { check, index, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { goals } from "./goals.ts";
import { users } from "./users.ts";

const goalMembers = pgTable(
  "goal_members",
  {
    goalId: uuid("goal_id")
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("goal_members_goal_id_user_id_idx").on(table.goalId, table.userId),
    index("goal_members_user_id_idx").on(table.userId),
  ],
);

const goalInvitations = pgTable(
  "goal_invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    goalId: uuid("goal_id")
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    inviteeId: uuid("invitee_id")
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    inviterId: uuid("inviter_id")
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
    tokenHash: text("token_hash").unique(),
    linkExpiresAt: timestamp("link_expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("goal_invitations_goal_id_invitee_id_idx").on(table.goalId, table.inviteeId),
    index("goal_invitations_invitee_id_idx").on(table.inviteeId),
    check(
      "goal_invitations_link_complete",
      sql`(${table.tokenHash} is null) = (${table.linkExpiresAt} is null)`,
    ),
  ],
);

export { goalInvitations, goalMembers };
