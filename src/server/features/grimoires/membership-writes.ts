import { and, eq, sql } from "drizzle-orm";
import type { RemovedPerson } from "@/domain/features/grimoires/membership.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import {
  grimoireInvitationOpenTo,
  grimoireMemberOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { expireAfterWrite } from "@/server/shared/db/read-cache.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

async function removeFromGrimoire(
  user: UserId,
  request: { readonly grimoireId: GrimoireId; readonly person: UserId },
): Promise<RemovedPerson["removed"] | "missing"> {
  const { grimoireId, person } = request;
  const outcome = await writeTransaction(
    "removeFromGrimoire",
    async (tx): Promise<RemovedPerson["removed"] | "missing"> => {
      const fighters = await lockGrimoires(tx, user, [grimoireId]);
      if (fighters === "missing") {
        return "missing";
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
      return rows[0]?.removed ?? "missing";
    },
    user,
  );
  expireAfterWrite(user, outcome !== "missing", {
    accounts: [person],
    grimoires: [grimoireId],
  });
  return outcome;
}

export { removeFromGrimoire };
