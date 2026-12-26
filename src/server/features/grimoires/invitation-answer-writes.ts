import { and, eq, gt, inArray, type SQL, sql } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { TOKEN_FORMAT } from "@/server/features/accounts/emailed-link.ts";
import { findEmailedLink } from "@/server/features/accounts/emailed-link-reads.ts";
import type { SignInLink } from "@/server/features/accounts/sign-in-link-reads.ts";
import {
  type SignUpDetails,
  signUpName,
  signUpParts,
} from "@/server/features/accounts/sign-in-writes.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";
import { lockAccountForWrite } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { grimoireInvitationTo } from "@/server/shared/db/owner-scope.ts";
import {
  expireAfterWrite,
  expireReads,
} from "@/server/shared/db/read-cache.ts";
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

type AcceptLinkResult =
  | {
      readonly kind: "accepted";
      readonly userId: UserId;
      readonly grimoireId: GrimoireId;
    }
  | { readonly kind: "needs-name" }
  | { readonly kind: "sign-in-link"; readonly link: SignInLink }
  | { readonly kind: "missing" };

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

const JOINED: SQL = sql`
  insert into ${grimoireMembers} (grimoire_id, user_id)
  select ${grimoires.id}, accepted.invitee_id
  from accepted join ${grimoires} on ${grimoires.id} = accepted.grimoire_id
  where ${grimoires.userId} <> accepted.invitee_id
  on conflict do nothing
`;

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
      if (answer === "decline") {
        const declined = await tx
          .delete(grimoireInvitations)
          .where(invitation)
          .returning({ id: grimoireInvitations.grimoireId });
        return declined.length === 0 ? "missing" : "declined";
      }
      await lockInvitingGrimoire(tx, invitation);
      await saveEndedFights(tx, fighters);
      const { rows } = await tx.execute(sql`
        with accepted as (
          delete from ${grimoireInvitations} where ${invitation}
          returning grimoire_id, invitee_id
        ),
        joined as (${JOINED})
        select from accepted
      `);
      return rows.length === 0 ? "missing" : "accepted";
    },
    user,
  );
  expireAfterWrite(user, outcome !== "missing", {
    accounts: [user],
    grimoires: [grimoireId],
  });
  return outcome;
}

const ACCEPTED_FIELDS = {
  grimoireId: sql`link.grimoire_id`.mapWith(grimoires.id),
  ready: sql<boolean>`account.id is not null`,
} as const;

async function acceptIn(
  tx: Transaction,
  t: Translate,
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
      tx.$with("joined", {}).as(JOINED),
      ...signUpParts(tx, t, "account", details),
    )
    .select(ACCEPTED_FIELDS)
    .from(sql`link left join account on true`);
  return accepted;
}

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
  const t = await getTranslations();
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
        accepted: await acceptIn(tx, t, invitation, details),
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
