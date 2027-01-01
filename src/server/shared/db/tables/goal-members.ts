import { sql } from "drizzle-orm";
import { check, index, snakeCase, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { goals } from "./goals.ts";
import { users } from "./users.ts";

const goalMembers = snakeCase.table(
  "goal_members",
  {
    goalId: uuid()
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    userId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    joinedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("goal_members_goal_id_user_id_idx").on(table.goalId, table.userId),
    index("goal_members_user_id_idx").on(table.userId),
  ],
);

const goalInvitations = snakeCase.table(
  "goal_invitations",
  {
    id: uuid().primaryKey().defaultRandom(),
    goalId: uuid()
      .$type<GoalId>()
      .notNull()
      .references(() => goals.id, { onDelete: "cascade" }),
    inviteeId: uuid()
      .$type<UserId>()
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    inviterId: uuid()
      .$type<UserId>()
      .references(() => users.id, { onDelete: "set null" }),
    tokenHash: text().unique(),
    linkExpiresAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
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
