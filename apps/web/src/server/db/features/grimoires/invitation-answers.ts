// Answers a pending quest invitation: from Quests, one quest at a time, or by
// its emailed acceptance link. Following the link signs the browser in as the
// invitee, completes an invited account's sign-up with the name they give, and
// accepts that one quest invitation.

import { and, eq, gt, ne, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { hashToken, TOKEN_FORMAT } from "@/server/auth/emailed-link.ts";
import {
  completeSignUpIn,
  type SignUpDetails,
} from "@/server/db/features/accounts/users-writes.ts";
import { lockAccountForWrite } from "@/server/db/shared/account-write-lock.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { grimoireInvitationTo } from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import {
  accountWrite,
  writeTransaction,
} from "@/server/db/shared/write-transaction.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/db/tables/grimoire-members.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { parseGrimoireId, parseUserId } from "@/shared/text/ids.ts";

type InvitationAnswer = "accept" | "decline";
type AnswerOutcome = "accepted" | "declined" | "missing";

// What came of continuing from an acceptance link: the invitee to sign in
// and the quest they joined; or that an invited account needs a valid
// name first; or that the link no longer works.
type AcceptLinkResult =
  | {
      readonly kind: "accepted";
      readonly userId: UserId;
      readonly questId: GrimoireId;
    }
  | { readonly kind: "needs-name" }
  | { readonly kind: "gone" };

// Answers invitee's pending invitation to the quest inside tx: accepting
// makes them a member, declining deletes it. Either way their other
// invitations stay pending. "missing" when there was none to answer.
async function answerIn(
  tx: Transaction,
  invitee: UserId,
  questId: GrimoireId,
  answer: InvitationAnswer,
): Promise<AnswerOutcome> {
  const answered = await tx
    .delete(grimoireInvitations)
    .where(
      and(
        eq(grimoireInvitations.questId, questId),
        grimoireInvitationTo(invitee),
      ),
    )
    .returning({ id: grimoireInvitations.id });
  if (answered.length === 0) {
    return "missing";
  }
  if (answer === "decline") {
    return "declined";
  }
  await tx
    .insert(grimoireMembers)
    .select(
      tx
        .select({
          questId: quests.id,
          userId: sql<string>`${invitee}::uuid`.as("user_id"),
          joinedAt: sql<Date>`now()`.as("joined_at"),
        })
        .from(quests)
        .where(and(eq(quests.id, questId), ne(quests.userId, invitee))),
    )
    .onConflictDoNothing();
  return "accepted";
}

// Answers the user's pending invitation to the quest. See answerIn.
async function answerInvitation(
  user: UserId,
  questId: GrimoireId,
  answer: InvitationAnswer,
): Promise<AnswerOutcome> {
  const outcome = await accountWrite("answer quest invitation", user, (tx) =>
    answerIn(tx, user, questId, answer),
  );
  // Either way the user's Pending is out of date when this is called:
  // expiring it also drops an invitation withdrawn or answered elsewhere.
  expireReads({ accounts: [user], quests: [questId] });
  return outcome;
}

// Continues from the acceptance link holding the token: completes an
// invited account's sign-up with its details, accepts that one quest
// invitation, and answers the invitee to sign in. A signed-up invitee needs
// no details and keeps theirs. All or nothing.
async function acceptInvitationLink(
  token: string,
  now: Date,
  details: SignUpDetails,
): Promise<AcceptLinkResult> {
  if (!TOKEN_FORMAT.test(token)) {
    return { kind: "gone" };
  }
  const link = and(
    eq(grimoireInvitations.tokenHash, await hashToken(token)),
    gt(grimoireInvitations.linkExpiresAt, now),
  );
  const result = await writeTransaction(
    "accept invitation link",
    async (tx): Promise<AcceptLinkResult> => {
      const [found] = await tx
        .select({ inviteeId: grimoireInvitations.inviteeId })
        .from(grimoireInvitations)
        .where(link);
      const inviteeId = parseUserId(found?.inviteeId ?? "");
      // Deleting the account locks it before its invitations. The invitation
      // can go, or get another link, while this waits.
      if (
        inviteeId === undefined ||
        (await lockAccountForWrite(tx, inviteeId)) === "missing"
      ) {
        return { kind: "gone" };
      }
      const [invitation] = await tx
        .select({ questId: grimoireInvitations.questId })
        .from(grimoireInvitations)
        .where(and(link, grimoireInvitationTo(inviteeId)))
        .for("update");
      const questId = parseGrimoireId(invitation?.questId ?? "");
      if (questId === undefined) {
        return { kind: "gone" };
      }
      if ((await completeSignUpIn(tx, inviteeId, details)) !== "signed-up") {
        return { kind: "needs-name" };
      }
      await answerIn(tx, inviteeId, questId, "accept");
      return { kind: "accepted", userId: inviteeId, questId };
    },
  );
  if (result.kind === "accepted") {
    expireReads({ accounts: [result.userId], quests: [result.questId] });
  }
  return result;
}

export { acceptInvitationLink, answerInvitation };
