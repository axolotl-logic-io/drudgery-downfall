import { and, eq, sql } from "drizzle-orm";
import type { RemovedPerson } from "@/domain/features/goals/membership.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { endPostponement } from "@/server/features/goals/goal-limit.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import { lockGoals } from "@/server/shared/db/goal-write-lock.ts";
import { goalInvitationOpenTo, goalMemberOpenTo } from "@/server/shared/db/owner-scope.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { goalInvitations, goalMembers } from "@/server/shared/db/tables/goal-members.ts";

type RemovalResult = (RemovedPerson & { readonly kind: "saved" }) | { readonly kind: "missing" };

function removeFromGoal(
  user: UserId,
  request: { readonly goalId: GoalId; readonly person: UserId },
): Promise<RemovalResult> {
  const { goalId, person } = request;
  const changed = { accounts: [person], goals: [goalId] };
  return saveChange(
    { name: "removeFromGoal", user, changed },
    async (tx): Promise<RemovalResult> => {
      const fighters = await lockGoals(tx, user, [goalId]);
      if (fighters === undefined) {
        return { kind: "missing" };
      }
      await saveEndedFights(
        tx,
        fighters.filter((id) => id === person),
      );
      const member = and(
        eq(goalMembers.goalId, goalId),
        eq(goalMembers.userId, person),
        goalMemberOpenTo(user),
      );
      const invitation = and(
        eq(goalInvitations.goalId, goalId),
        eq(goalInvitations.inviteeId, person),
        goalInvitationOpenTo(user),
      );
      const { rows } = await tx.execute<{
        removed: RemovedPerson["removed"] | null;
      }>(sql`
        with member as (
          delete from ${goalMembers} where ${member} returning user_id
        ),
        invitation as (
          delete from ${goalInvitations} where ${invitation} returning id
        )
        select case
          when exists (select from member) then 'member'
          when exists (select from invitation) then 'invitation'
        end as removed
      `);
      const removed = rows[0]?.removed ?? undefined;
      if (removed === "member") {
        await endPostponement(tx, person, goalId);
      }
      return removed === undefined ? { kind: "missing" } : { kind: "saved", removed };
    },
  );
}

export { removeFromGoal };
