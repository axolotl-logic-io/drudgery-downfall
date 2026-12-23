// Answers a pending quest invitation: from Quests, one quest at a time, or by
// its emailed acceptance link. Following the link signs the browser in as the
// invitee, completes an invited account's sign-up with the name they give, and
// accepts that one quest invitation.

import { and, eq, gt, type SQL, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  hashToken,
  TOKEN_FORMAT,
} from "@/server/features/accounts/emailed-link.ts";
import { findEmailedLink } from "@/server/features/accounts/emailed-link-reads.ts";
import type { SignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import {
  type SignUpDetails,
  signInParts,
  signUpName,
} from "@/server/features/accounts/sign-in-writes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { grimoireInvitationTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  accountWrite,
  writeTransaction,
} from "@/server/shared/db/write-transaction.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

type InvitationAnswer = "accept" | "decline";
type AnswerOutcome = "accepted" | "declined" | "missing";

// What came of continuing from an acceptance link: the invitee to sign in
// and the quest they joined; or that an invited account needs a valid
// name first; or that a sign-in link holds the token instead; or that no
// link that works does.
type AcceptLinkResult =
  | {
      readonly kind: "accepted";
      readonly userId: UserId;
      readonly questId: GrimoireId;
    }
  | { readonly kind: "needs-name" }
  | { readonly kind: "sign-in-link"; readonly link: SignInLink }
  | { readonly kind: "gone" };

// Answers the user's pending invitation to the quest: accepting makes them a
// member, declining deletes it. Either way their other invitations stay
// pending. "missing" when there was none to answer.
async function answerInvitation(
  user: UserId,
  questId: GrimoireId,
  answer: InvitationAnswer,
): Promise<AnswerOutcome> {
  const invitation = and(
    eq(grimoireInvitations.questId, questId),
    grimoireInvitationTo(user),
  );
  const outcome = await accountWrite(
    "answer quest invitation",
    user,
    async (tx): Promise<AnswerOutcome> => {
      const { rows } = await tx.execute(sql`
        with answered as (
          delete from ${grimoireInvitations} where ${invitation}
          returning quest_id
        ),
        joined as (
          insert into ${grimoireMembers} (quest_id, user_id)
          select ${quests.id}, ${user}::uuid
          from answered join ${quests} on ${quests.id} = answered.quest_id
          where ${answer === "accept"} and ${quests.userId} <> ${user}
          on conflict do nothing
        )
        select from answered
      `);
      if (rows.length === 0) {
        return "missing";
      }
      if (answer === "decline") {
        return "declined";
      }
      return "accepted";
    },
  );
  // Either way the user's Pending is out of date when this is called:
  // expiring it also drops an invitation withdrawn or answered elsewhere.
  expireReads({ accounts: [user], quests: [questId] });
  return outcome;
}

interface AcceptedRow {
  readonly questId: string;
  // Whether the invitee is, or has just been, signed up.
  readonly ready: boolean;
  // Their new Life.
  readonly lifeId: string | null;
}

// Accepts the invitation whose acceptance link has the token hash, for the
// invitee, whose account tx has locked: deletes it, makes them a member,
// completes an invited account's sign-up, and makes their Life, all in one
// statement. An invited account without a valid name changes nothing.
// Undefined when the link no longer works, as when the invitation went while
// tx waited for the account.
async function acceptIn(
  tx: Transaction,
  inviteeId: UserId,
  link: SQL | undefined,
  details: SignUpDetails,
): Promise<AcceptedRow | undefined> {
  const [accepted] = await tx
    .with(
      tx.$with("link", {}).as(sql`
        select id, quest_id, invitee_id from ${grimoireInvitations}
        where ${and(link, grimoireInvitationTo(inviteeId))}
        for update
      `),
      tx.$with("account", {}).as(sql`
        select ${users.id} from link
        join ${users} on ${users.id} = link.invitee_id
        where ${users.accountState} <> 'invited'
          or ${signUpName(details)}::text is not null
      `),
      tx.$with("accepted", {}).as(sql`
        delete from ${grimoireInvitations} using link, account
        where ${grimoireInvitations.id} = link.id
        returning ${grimoireInvitations.questId}, ${grimoireInvitations.inviteeId}
      `),
      tx.$with("joined", {}).as(sql`
        insert into ${grimoireMembers} (quest_id, user_id)
        select ${quests.id}, accepted.invitee_id
        from accepted join ${quests} on ${quests.id} = accepted.quest_id
        where ${quests.userId} <> accepted.invitee_id
        on conflict do nothing
      `),
      ...signInParts(tx, "account", details),
    )
    .select({
      questId: sql<string>`link.quest_id`,
      ready: sql<boolean>`account.id is not null`,
      lifeId: sql<string | null>`life.id`,
    })
    .from(sql`link left join account on true left join life on true`);
  return accepted;
}

// Continues from the acceptance link holding the token: completes an
// invited account's sign-up with its details, accepts that one quest
// invitation, makes the invitee's Life unless they have one, and answers the
// invitee to sign in. A signed-up invitee needs no details and keeps theirs.
// All or nothing. The same query finds a sign-in link that holds the token.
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
  const { inviteeId, signInLink, accepted } = await writeTransaction(
    "accept invitation link",
    async (tx) => {
      const found = await findEmailedLink(tx, token, now);
      if (found.inviteeId === undefined) {
        return { ...found, accepted: undefined };
      }
      return {
        ...found,
        accepted: await acceptIn(tx, found.inviteeId, link, details),
      };
    },
  );
  const questId = parseGrimoireId(accepted?.questId ?? "");
  if (signInLink !== undefined) {
    return { kind: "sign-in-link", link: signInLink };
  }
  if (inviteeId === undefined || questId === undefined) {
    return { kind: "gone" };
  }
  if (accepted?.ready !== true) {
    return { kind: "needs-name" };
  }
  const life = parseGrimoireId(accepted.lifeId ?? "");
  expireReads({
    accounts: [inviteeId],
    quests: [questId, life].filter((id) => id !== undefined),
  });
  return { kind: "accepted", userId: inviteeId, questId };
}

export { acceptInvitationLink, answerInvitation };
