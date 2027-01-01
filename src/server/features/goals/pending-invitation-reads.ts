import { asc, desc, eq, type SQL } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { PendingGoal } from "@/domain/features/goals/membership.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { displayName } from "@/server/features/accounts/display-name.ts";
import { goalInvitationTo } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { goalInvitations } from "@/server/shared/db/tables/goal-members.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const inviters = alias(users, "inviters");

const PENDING_FIELDS = {
  goalId: goals.id,
  name: goals.name,
} as const;

const PENDING_ROW_FIELDS = {
  ...PENDING_FIELDS,
  inviterName: inviters.name,
  inviterEmail: inviters.email,
} as const;
type PendingRows = readonly Row<typeof PENDING_ROW_FIELDS>[];

function pendingColumn(user: UserId): SQL<PendingRows> {
  return readRows(PENDING_ROW_FIELDS, (select) =>
    select
      .from(goalInvitations)
      .innerJoin(goals, eq(goals.id, goalInvitations.goalId))
      .innerJoin(inviters, eq(inviters.id, goalInvitations.inviterId))
      .where(goalInvitationTo(user))
      .orderBy(desc(goalInvitations.createdAt), asc(goals.id)),
  );
}

function toPendingGoals(rows: PendingRows): PendingGoal[] {
  return rows.map(({ inviterName, inviterEmail, ...invitation }) => ({
    ...invitation,
    invitedBy: displayName(inviterName, inviterEmail),
  }));
}

export { inviters, PENDING_FIELDS, pendingColumn, toPendingGoals };
