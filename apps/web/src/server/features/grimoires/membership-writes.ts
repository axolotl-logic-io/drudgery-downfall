// Quest membership, stored in Postgres. A quest is open to its owner and its
// accepted members (src/server/shared/db/owner-scope.ts). Anyone the quest is
// open to may invite people
// (src/server/features/grimoires/invitation-writes.ts), see who is in it and
// remove a member or withdraw a pending invitation; no one can remove the
// owner, who is never a member row. A pending invitation opens nothing of the
// quest: only its invitee sees it, at the top of Quests, and only they accept
// or decline it (src/server/features/grimoires/invitation-answers.ts).

import { and, eq, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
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

// Removes someone from the quest, as user: a member, user included, or a
// pending invitee, whose invitation is withdrawn. Answers "missing" when
// there is no one to remove: person is the owner or a stranger to the quest,
// or the quest isn't open to user. What a removed member wrote stays in the
// quest.
async function removeFromGrimoire(
  user: UserId,
  request: { readonly questId: GrimoireId; readonly person: UserId },
): Promise<"removed" | "missing"> {
  const { questId, person } = request;
  const outcome = await writeTransaction(
    "remove from quest",
    async (tx): Promise<"removed" | "missing"> => {
      if ((await lockGrimoires(tx, user, [questId])) === "missing") {
        return "missing";
      }
      const member = and(
        eq(grimoireMembers.questId, questId),
        eq(grimoireMembers.userId, person),
        grimoireMemberOpenTo(user),
      );
      const invitation = and(
        eq(grimoireInvitations.questId, questId),
        eq(grimoireInvitations.inviteeId, person),
        grimoireInvitationOpenTo(user),
      );
      const { rows } = await tx.execute(sql`
        with member as (
          delete from ${grimoireMembers} where ${member} returning user_id
        ),
        invitation as (
          delete from ${grimoireInvitations} where ${invitation} returning id
        )
        select from member union all select from invitation
      `);
      if (rows.length === 0) {
        return "missing";
      }
      return "removed";
    },
  );
  if (outcome === "removed") {
    expireReads({ accounts: [person], quests: [questId] });
  }
  return outcome;
}

export { removeFromGrimoire };
