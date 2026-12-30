import { and, eq, type SQL, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { Translate } from "@/i18n/translate.ts";
import { displayName } from "@/server/features/accounts/display-name.ts";
import { normalizeEmail } from "@/server/features/accounts/email.ts";
import { newToken } from "@/server/features/accounts/emailed-link.ts";
import { invitationCounting } from "@/server/features/accounts/rate-limits.ts";
import { grimoireInvitationEmail } from "@/server/features/grimoires/grimoire-invitation-email.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { EmailError, type EmailProblem } from "@/server/shared/email/email-failure.ts";
import { sendEmail } from "@/server/shared/email/send-email.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";
import {
  INVITATION_LINK_LIFETIME_DAYS,
  INVITATIONS_PER_HOUR,
} from "@/shared/constants/grimoires.ts";
import { SIGN_IN_LINK_PATH } from "@/shared/constants/routes.ts";
import { MS_PER_DAY } from "@/shared/constants/time.ts";

interface InviteResult {
  readonly kind: "invited" | "unsent" | "in-grimoire" | "limited" | "missing";
}

type AccountRow = typeof users.$inferSelect;
type GrimoireRow = typeof grimoires.$inferSelect;

interface InvitationRow extends Record<string, unknown> {
  readonly name: GrimoireRow["name"];
  readonly inGrimoire: boolean;
  readonly count: number | null;
  readonly inviteeId: AccountRow["id"] | null;
  readonly inviteeState: AccountRow["accountState"] | null;
  readonly inviterName: AccountRow["name"];
  readonly inviterEmail: AccountRow["email"];
  readonly ownerName: AccountRow["name"];
  readonly ownerEmail: AccountRow["email"] | null;
}

interface Invitation {
  readonly grimoireId: GrimoireId;
  readonly inviter: UserId;
  readonly email: string;
  readonly tokenHash: string;
  readonly now: Date;
}

async function saveInvitation(
  tx: Transaction,
  { grimoireId, inviter, email, tokenHash, now }: Invitation,
  increment: SQL,
): Promise<InvitationRow | undefined> {
  const counting = invitationCounting(inviter, now, {
    increment,
    from: sql`grimoire where not in_grimoire`,
  });
  const linkExpiresAt = new Date(now.getTime() + INVITATION_LINK_LIFETIME_DAYS * MS_PER_DAY);
  const { rows } = await tx.execute<InvitationRow>(sql`
    with existing as (
      select id, account_state from ${users} where email = ${email}
    ),
    grimoire as (
      select ${grimoires.id}, ${grimoires.name}, ${grimoires.userId} as owner_id,
        exists (
          select from existing
          where existing.id = ${grimoires.userId} or existing.id in (
            select user_id from ${grimoireMembers} where grimoire_id = ${grimoires.id}
          )
        ) as in_grimoire
      from ${grimoires}
      where ${and(eq(grimoires.id, grimoireId), grimoireOpenTo(inviter))}
    ),
    counted as (${counting.counted}),
    created as (
      insert into ${users} (email, account_state)
      select ${email}, 'invited' from counted
      where count <= ${counting.limit} and not exists (select from existing)
      on conflict (email) do nothing
      returning id, account_state
    ),
    invitee as (
      select existing.* from existing, counted
      where count <= ${counting.limit}
      union all select * from created
    ),
    invitation as (
      insert into ${grimoireInvitations}
        (grimoire_id, invitee_id, inviter_id, token_hash, link_expires_at)
      select grimoire.id, invitee.id, ${inviter}::uuid, ${tokenHash},
        ${databaseInstant(linkExpiresAt)}
      from grimoire, invitee
      on conflict (grimoire_id, invitee_id) do update set
        token_hash = excluded.token_hash,
        link_expires_at = excluded.link_expires_at,
        inviter_id = excluded.inviter_id
      returning invitee_id
    ),
    expired_counts as (${counting.expired})
    select grimoire.name, grimoire.in_grimoire as "inGrimoire", counted.count,
      invitation.invitee_id as "inviteeId",
      invitee.account_state as "inviteeState",
      inviter.name as "inviterName", inviter.email as "inviterEmail",
      owner.name as "ownerName", owner.email as "ownerEmail"
    from grimoire
    join ${users} as inviter on inviter.id = ${inviter}
    left join ${users} as owner
      on owner.id = grimoire.owner_id and owner.id <> inviter.id
    left join counted on true
    left join invitation on true
    left join invitee on invitee.id = invitation.invitee_id
  `);
  return rows[0];
}

type InvitationResult =
  | { readonly kind: "saved"; readonly invitation: InvitationRow }
  | { readonly kind: "missing" | "in-grimoire" | "limited" };

function lockAndSaveInvitation(invitation: Invitation): Promise<InvitationResult> {
  const { inviter, grimoireId } = invitation;
  const accounts: UserId[] = [];
  return saveChange(
    {
      name: "inviteToGrimoire",
      user: inviter,
      changed: { accounts, grimoires: [grimoireId] },
    },
    async (tx): Promise<InvitationResult> => {
      if ((await lockGrimoires(tx, inviter, [grimoireId])) === undefined) {
        return { kind: "missing" };
      }
      let saved = await saveInvitation(tx, invitation, sql`1`);
      if (saved?.inviteeId === null && isAllowed(saved)) {
        saved = await saveInvitation(tx, invitation, sql`0`);
        if (saved?.inviteeId === null && isAllowed(saved)) {
          throw new Error("An invited account was not saved");
        }
      }
      if (saved === undefined) {
        return { kind: "missing" };
      }
      if (saved.inGrimoire) {
        return { kind: "in-grimoire" };
      }
      if (saved.inviteeId === null) {
        return { kind: "limited" };
      }
      accounts.push(saved.inviteeId);
      return { kind: "saved", invitation: saved };
    },
  );
}

function isAllowed({ count }: InvitationRow): boolean {
  return count !== null && count <= INVITATIONS_PER_HOUR;
}

function emailProblem(error: unknown): EmailProblem {
  if (error instanceof EmailError) {
    const { problem } = error;
    return problem;
  }
  return "our-bug";
}

async function inviteToGrimoire(
  t: Translate,
  inviter: UserId,
  request: {
    readonly grimoireId: GrimoireId;
    readonly email: string;
    readonly origin: string;
  },
  now: Date,
): Promise<InviteResult> {
  const { grimoireId, origin } = request;
  const email = normalizeEmail(request.email);
  const token = newToken();
  const tokenHash = hexSha256(token);
  const result = await lockAndSaveInvitation({ grimoireId, inviter, email, tokenHash, now });
  if (result.kind !== "saved") {
    return result;
  }
  const { invitation: saved } = result;
  const owner: string | undefined =
    saved.ownerEmail === null ? undefined : displayName(saved.ownerName, saved.ownerEmail);
  const url = new URL(SIGN_IN_LINK_PATH, origin);
  url.searchParams.set("token", token);
  try {
    await sendEmail(
      grimoireInvitationEmail(t, {
        to: email,
        url: url.href,
        grimoireName: saved.name,
        invitedBy: displayName(saved.inviterName, saved.inviterEmail),
        owner,
        invitedAccount: saved.inviteeState === "invited",
        idempotencyKey: `grimoire-invitation/${tokenHash}`,
      }),
    );
  } catch (error) {
    logFailure(
      "email-error",
      emailProblem(error),
      { operation: "inviteToGrimoire", account: inviter },
      error,
    );
    return { kind: "unsent" };
  }
  return { kind: "invited" };
}

export type { InviteResult };
export { inviteToGrimoire };
