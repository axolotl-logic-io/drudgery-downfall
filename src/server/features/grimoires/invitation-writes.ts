// Invites an address to a grimoire by email.
//
// Inviting an address with no account creates an invited account for it at once
// (src/server/features/accounts/user-writes.ts), and every later invitation
// to the address uses that account. Each invitation is emailed with an
// acceptance link of its own, which works for INVITATION_LINK_LIFETIME_DAYS and
// only once (src/server/features/grimoires/invitation-answer-writes.ts).

import { and, eq, type SQL, sql } from "drizzle-orm";
import {
  INVITATION_LINK_LIFETIME_DAYS,
  INVITATIONS_PER_HOUR,
} from "@/constants/features/grimoires/grimoires.ts";
import { SIGN_IN_LINK_PATH } from "@/constants/shared/routes.ts";
import { MS_PER_DAY } from "@/constants/shared/time.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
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
import { expireReads } from "@/server/shared/db/read-cache.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import {
  EmailError,
  type EmailProblem,
} from "@/server/shared/email/email-failure.ts";
import { sendEmail } from "@/server/shared/email/send-email.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";

// What came of inviting an address to a grimoire:
// - invited: the invitation is pending and its link was emailed; a pending
//   invitation is sent again with a fresh link.
// - unsent: the invitation is pending but its email failed; inviting again
//   resends it.
// - in-grimoire: the address is the owner's or a member's; nothing changed.
// - limited: the inviter has sent too many invitations lately, so this
//   one wasn't saved. Every invitation to an address outside the grimoire
//   counts, also one over the limit or one whose email fails.
// - missing: the grimoire isn't open to the inviter.
interface InviteResult {
  readonly kind: "invited" | "unsent" | "in-grimoire" | "limited" | "missing";
}

type AccountRow = typeof users.$inferSelect;
type GrimoireRow = typeof grimoires.$inferSelect;

// The parts of saveInvitation's answer. Null accounts belong to an invitation
// that wasn't saved.
interface InvitationRow extends Record<string, unknown> {
  readonly name: GrimoireRow["name"];
  readonly inGrimoire: boolean;
  // The inviter's invitations this hour, null when this one isn't counted.
  readonly count: number | null;
  readonly inviteeId: AccountRow["id"] | null;
  readonly inviteeState: AccountRow["accountState"] | null;
  readonly inviterName: AccountRow["name"];
  readonly inviterEmail: AccountRow["email"];
  // Null when the owner invites.
  readonly ownerName: AccountRow["name"];
  readonly ownerEmail: AccountRow["email"] | null;
}

interface Invitation {
  readonly grimoireId: GrimoireId;
  readonly inviter: UserId;
  // Normalized.
  readonly email: string;
  readonly tokenHash: string;
  readonly now: Date;
}

// Saves the invitation with its acceptance link, in one statement, as far as
// its rules allow. An address that is already the owner's or a member's saves
// nothing and counts nothing. An invitation over the inviter's limit is
// counted, and saves nothing else. Otherwise the address's account, invited if
// it has none, gets the invitation, new or replaced. Undefined when the
// grimoire, which tx has locked, isn't open to the inviter.
//
// The statement can't see an account that another request made for the address
// after it began, so it then saves no invitation. An existing account is never
// updated to find it.
async function saveInvitation(
  tx: Transaction,
  { grimoireId, inviter, email, tokenHash, now }: Invitation,
  increment: SQL,
): Promise<InvitationRow | undefined> {
  const counting = invitationCounting(inviter, now, {
    increment,
    from: sql`grimoire where not in_grimoire`,
  });
  const linkExpiresAt = new Date(
    now.getTime() + INVITATION_LINK_LIFETIME_DAYS * MS_PER_DAY,
  );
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

// Locks the grimoire and saves the invitation. When another request makes the
// address's account at the same time, this tries once more, without counting
// the invitation again, and then finds the account. "missing" when the grimoire
// isn't open to the inviter.
function lockAndSaveInvitation(
  invitation: Invitation,
): Promise<InvitationRow | "missing"> {
  return writeTransaction("inviteToGrimoire", async (tx) => {
    const { inviter, grimoireId } = invitation;
    if ((await lockGrimoires(tx, inviter, [grimoireId])) === "missing") {
      return "missing";
    }
    const saved = await saveInvitation(tx, invitation, sql`1`);
    if (saved === undefined) {
      return "missing";
    }
    if (saved.inviteeId !== null || !isAllowed(saved)) {
      return saved;
    }
    const retried = await saveInvitation(tx, invitation, sql`0`);
    if (retried?.inviteeId === null && isAllowed(retried)) {
      throw new Error("An invited account was not saved");
    }
    return retried ?? "missing";
  });
}

// Whether the invitation was counted and is within the inviter's limit.
function isAllowed({ count }: InvitationRow): boolean {
  return count !== null && count <= INVITATIONS_PER_HOUR;
}

// What to log an unsent invitation email as.
function emailProblem(error: unknown): EmailProblem {
  if (error instanceof EmailError) {
    const { problem } = error;
    return problem;
  }
  return "our-bug";
}

// Invites the address to the grimoire, as inviter, and emails the invitee an
// acceptance link at origin. Creates an invited account for an address with
// none. See InviteResult.
async function inviteToGrimoire(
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
  const saved = await lockAndSaveInvitation({
    grimoireId,
    inviter,
    email,
    tokenHash,
    now,
  });
  if (saved === "missing") {
    // The grimoire went, or the inviter left it, while the page showed it.
    expireReads({ accounts: [inviter] });
    return { kind: "missing" };
  }
  if (saved.inGrimoire) {
    return { kind: "in-grimoire" };
  }
  const { inviteeId } = saved;
  if (inviteeId === null) {
    return { kind: "limited" };
  }
  expireReads({ accounts: [inviteeId], grimoires: [grimoireId] });
  const owner: string | undefined =
    saved.ownerEmail === null
      ? undefined
      : displayName(saved.ownerName, saved.ownerEmail);
  const url = new URL(SIGN_IN_LINK_PATH, origin);
  url.searchParams.set("token", token);
  try {
    await sendEmail(
      grimoireInvitationEmail({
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
    logFailure("email-error", emailProblem(error), "inviteToGrimoire", error);
    return { kind: "unsent" };
  }
  return { kind: "invited" };
}

export type { InviteResult };
export { inviteToGrimoire };
