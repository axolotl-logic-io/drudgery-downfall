// Grimoire membership, stored in Postgres. A grimoire is open to its owner and
// its accepted members (src/server/shared/db/owner-scope.ts). Anyone the
// grimoire is open to may invite people
// (src/server/features/grimoires/invitation-writes.ts), see who is in it and
// remove a member or withdraw a pending invitation; no one can remove the
// owner, who is never a member row. A pending invitation opens nothing of the
// grimoire: only its invitee sees it, at the top of Grimoires, and only they
// accept or decline it
// (src/server/features/grimoires/invitation-answer-writes.ts).

import { and, eq, sql } from "drizzle-orm";
import type { RemovedPerson } from "@/domain/features/grimoires/membership.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import {
  grimoireInvitationOpenTo,
  grimoireMemberOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

// Removes someone from the grimoire, as user: a member, user included, or a
// pending invitee, whose invitation is withdrawn. Answers which of the two they
// were: someone can accept while a page still shows them as invited. "missing"
// when there is no one to remove: person is the owner or a stranger to the
// grimoire, or the grimoire isn't open to user. What a removed member wrote
// stays in the grimoire.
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
  );
  if (outcome === "missing") {
    // The person or the grimoire has already gone, so the user's page is out of
    // date.
    expireReads({ accounts: [user] });
  } else {
    expireReads({ accounts: [person], grimoires: [grimoireId] });
  }
  return outcome;
}

export { removeFromGrimoire };
