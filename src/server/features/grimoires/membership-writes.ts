import { and, eq, sql } from "drizzle-orm";
import type { RemovedPerson } from "@/domain/features/grimoires/membership.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { saveEndedFights } from "@/server/features/skirmishes/ended-stays.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { grimoireInvitationOpenTo, grimoireMemberOpenTo } from "@/server/shared/db/owner-scope.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";

type RemovalResult = (RemovedPerson & { readonly kind: "saved" }) | { readonly kind: "missing" };

function removeFromGrimoire(
  user: UserId,
  request: { readonly grimoireId: GrimoireId; readonly person: UserId },
): Promise<RemovalResult> {
  const { grimoireId, person } = request;
  const changed = { accounts: [person], grimoires: [grimoireId] };
  return saveChange(
    { name: "removeFromGrimoire", user, changed },
    async (tx): Promise<RemovalResult> => {
      const fighters = await lockGrimoires(tx, user, [grimoireId]);
      if (fighters === undefined) {
        return { kind: "missing" };
      }
      await saveEndedFights(
        tx,
        fighters.filter((id) => id === person),
      );
      const member = and(
        eq(grimoireMembers.grimoireId, grimoireId),
        eq(grimoireMembers.userId, person),
        grimoireMemberOpenTo(user),
      );
      const invitation = and(
        eq(grimoireInvitations.grimoireId, grimoireId),
        eq(grimoireInvitations.inviteeId, person),
        grimoireInvitationOpenTo(user),
      );
      const { rows } = await tx.execute<{
        removed: RemovedPerson["removed"] | null;
      }>(sql`
        with member as (
          delete from ${grimoireMembers} where ${member} returning user_id
        ),
        invitation as (
          delete from ${grimoireInvitations} where ${invitation} returning id
        )
        select case
          when exists (select from member) then 'member'
          when exists (select from invitation) then 'invitation'
        end as removed
      `);
      const removed = rows[0]?.removed ?? undefined;
      return removed === undefined ? { kind: "missing" } : { kind: "saved", removed };
    },
  );
}

export { removeFromGrimoire };
