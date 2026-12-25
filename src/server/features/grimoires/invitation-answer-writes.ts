// Answers a pending grimoire invitation: from Grimoires, one grimoire at a
// time, or by its emailed acceptance link. Following the link signs the browser
// in as the invitee, completes an invited account's sign-up with the name they
// give, and accepts that one grimoire invitation.

import { and, eq, gt, inArray, type SQL, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { TOKEN_FORMAT } from "@/server/features/accounts/emailed-link.ts";
import { findEmailedLink } from "@/server/features/accounts/emailed-link-reads.ts";
import type { SignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import {
  type SignUpDetails,
  signUpName,
  signUpPart,
} from "@/server/features/accounts/sign-in-writes.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";
import { lockAccountForWrite } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { grimoireInvitationTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

type InvitationAnswer = "accept" | "decline";
type AnswerOutcome = "accepted" | "declined" | "missing";

// What came of continuing from an acceptance link: the invitee to sign in and
// the grimoire they joined; or that an invited account needs a valid name
// first; or that a sign-in link holds the token instead; or that no link that
// works does.
type AcceptLinkResult =
  | {
      readonly kind: "accepted";
      readonly userId: UserId;
      readonly grimoireId: GrimoireId;
    }
  | { readonly kind: "needs-name" }
  | { readonly kind: "sign-in-link"; readonly link: SignInLink }
  | { readonly kind: "missing" };

// Locks the grimoire of a pending invitation, which isn't open to its invitee
// yet, so an invitation or a removal there waits until the invitee has joined.
// A later statement must check the invitation again: it can go while this waits.
async function lockInvitingGrimoire(
  tx: Transaction,
  invitation: SQL | undefined,
): Promise<void> {
  await tx
    .select({ id: grimoires.id })
    .from(grimoires)
    .where(
      inArray(
        grimoires.id,
        tx
          .select({ id: grimoireInvitations.grimoireId })
          .from(grimoireInvitations)
          .where(invitation),
      ),
    )
    .for("no key update");
}

// Answers the user's pending invitation to the grimoire: accepting makes them a
// member, declining deletes it. Either way their other invitations stay
// pending. "missing" when there was none to answer.
async function answerInvitation(
  user: UserId,
  grimoireId: GrimoireId,
  answer: InvitationAnswer,
): Promise<AnswerOutcome> {
  const invitation = and(
    eq(grimoireInvitations.grimoireId, grimoireId),
    grimoireInvitationTo(user),
  );
  const outcome = await writeTransaction(
    "answerInvitation",
    async (tx): Promise<AnswerOutcome> => {
      const fighters = await lockAccountForWrite(tx, user);
      if (fighters === "missing") {
        return "missing";
      }
      if (answer === "accept") {
        await lockInvitingGrimoire(tx, invitation);
        await saveEndedFights(tx, fighters);
      }
      const { rows } = await tx.execute(sql`
        with answered as (
          delete from ${grimoireInvitations} where ${invitation}
          returning grimoire_id
        ),
        joined as (
          insert into ${grimoireMembers} (grimoire_id, user_id)
          select ${grimoires.id}, ${user}::uuid
          from answered join ${grimoires} on ${grimoires.id} = answered.grimoire_id
          where ${answer === "accept"} and ${grimoires.userId} <> ${user}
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
  if (outcome === "missing") {
    // The invitation was withdrawn or answered elsewhere, so the user's page is
    // out of date.
    expireReads({ accounts: [user] });
  } else {
    expireReads({ accounts: [user], grimoires: [grimoireId] });
  }
  return outcome;
}

const ACCEPTED_FIELDS = {
  grimoireId: sql`link.grimoire_id`.mapWith(grimoires.id),
  // Whether the invitee is, or has just been, signed up.
  ready: sql<boolean>`account.id is not null`,
} as const;

// Accepts the invitation whose acceptance link has the token hash, once tx has
// locked the invitee's account and the grimoire: deletes it, makes them a
// member, and completes an invited account's sign-up, all in one statement. An
// invited account without a valid name changes nothing.
// Undefined when the link no longer works, as when the invitation went while
// tx waited for a lock.
async function acceptIn(
  tx: Transaction,
  invitation: SQL | undefined,
  details: SignUpDetails,
): Promise<Row<typeof ACCEPTED_FIELDS> | undefined> {
  const [accepted] = await tx
    .with(
      tx.$with("link", {}).as(sql`
        select id, grimoire_id, invitee_id from ${grimoireInvitations}
        where ${invitation}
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
        returning ${grimoireInvitations.grimoireId}, ${grimoireInvitations.inviteeId}
      `),
      tx.$with("joined", {}).as(sql`
        insert into ${grimoireMembers} (grimoire_id, user_id)
        select ${grimoires.id}, accepted.invitee_id
        from accepted join ${grimoires} on ${grimoires.id} = accepted.grimoire_id
        where ${grimoires.userId} <> accepted.invitee_id
        on conflict do nothing
      `),
      signUpPart(tx, "account", details),
    )
    .select(ACCEPTED_FIELDS)
    .from(sql`link left join account on true`);
  return accepted;
}

// Continues from the acceptance link holding the token: completes an invited
// account's sign-up with its details, accepts that one grimoire invitation, and
// answers the invitee to sign in. A signed-up invitee needs no details and
// keeps theirs.
// All or nothing. The same query finds a sign-in link that holds the token.
async function acceptInvitationLink(
  token: string,
  now: Date,
  details: SignUpDetails,
): Promise<AcceptLinkResult> {
  if (!TOKEN_FORMAT.test(token)) {
    return { kind: "missing" };
  }
  const link = and(
    eq(grimoireInvitations.tokenHash, hexSha256(token)),
    gt(grimoireInvitations.linkExpiresAt, now),
  );
  const { inviteeId, signInLink, accepted } = await writeTransaction(
    "acceptInvitationLink",
    async (tx) => {
      const found = await findEmailedLink(tx, token, now);
      if (found.inviteeId === undefined) {
        return { ...found, accepted: undefined };
      }
      const invitation = and(link, grimoireInvitationTo(found.inviteeId));
      await lockInvitingGrimoire(tx, invitation);
      await saveEndedFights(tx, found.fighters);
      return {
        ...found,
        accepted: await acceptIn(tx, invitation, details),
      };
    },
  );
  if (signInLink !== undefined) {
    return { kind: "sign-in-link", link: signInLink };
  }
  if (inviteeId === undefined || accepted === undefined) {
    return { kind: "missing" };
  }
  if (!accepted.ready) {
    return { kind: "needs-name" };
  }
  const { grimoireId } = accepted;
  expireReads({ accounts: [inviteeId], grimoires: [grimoireId] });
  return { kind: "accepted", userId: inviteeId, grimoireId };
}

export { acceptInvitationLink, answerInvitation };
