// Quest membership, stored in Postgres. A quest is open to its owner and its
// accepted members (src/server/db/shared/owner-scope.ts). Anyone the quest is
// open to may invite people
// (src/server/db/features/grimoires/invitation-writes.ts), see who is in it and
// remove a member or withdraw a pending invitation; no one can remove the
// owner, who is never a member row. A pending invitation opens nothing of the
// quest: only its invitee sees it, at the top of Quests, and only they accept
// or decline it (src/server/db/features/grimoires/invitation-answers.ts).

import { and, eq } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { lockGrimoires } from "@/server/db/shared/grimoire-write-lock.ts";
import {
  grimoireInvitationOpenTo,
  grimoireMemberOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/db/tables/grimoire-members.ts";

// Removes someone from the quest, as user: a member, user included, or a
// pending invitee, whose invitation is withdrawn. Answers "missing" when
// there is no one to remove: person is the owner or a stranger to the quest,
// or the quest isn't open to user. What a removed member wrote stays in the
// quest.
async function removeFromGrimoire(
  user: UserId,
  request: { readonly questId: GrimoireId; readonly person: UserId },
): Promise<"removed" | "missing"> {
  const outcome = await writeTransaction(
    "remove from quest",
    async (tx): Promise<"removed" | "missing"> => {
      if ((await lockGrimoires(tx, user, [request.questId])) === "missing") {
        return "missing";
      }
      const member = and(
        eq(grimoireMembers.questId, request.questId),
        eq(grimoireMembers.userId, request.person),
        grimoireMemberOpenTo(user),
      );
      const members = await tx
        .delete(grimoireMembers)
        .where(member)
        .returning({ userId: grimoireMembers.userId });
      const invitations = await tx
        .delete(grimoireInvitations)
        .where(
          and(
            eq(grimoireInvitations.questId, request.questId),
            eq(grimoireInvitations.inviteeId, request.person),
            grimoireInvitationOpenTo(user),
          ),
        )
        .returning({ id: grimoireInvitations.id });
      if (members.length + invitations.length === 0) {
        return "missing";
      }
      return "removed";
    },
  );
  if (outcome === "removed") {
    expireReads({ accounts: [request.person], quests: [request.questId] });
  }
  return outcome;
}

export { removeFromGrimoire };
