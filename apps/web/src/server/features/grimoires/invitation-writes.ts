// Invites an address to a quest by email.
//
// Inviting an address with no account creates an invited account for it at once
// (src/server/features/accounts/users-writes.ts), and every later invitation
// to the address uses that account. Each invitation is emailed with an
// acceptance link of its own, which works for INVITATION_LINK_LIFETIME_DAYS and
// only once (src/server/features/grimoires/invitation-answers.ts).

import { and, eq, type SQL, sql } from "drizzle-orm";
import {
  INVITATION_LINK_LIFETIME_DAYS,
  INVITATIONS_PER_HOUR,
} from "@/constants/features/grimoires/grimoires.ts";
import { SIGN_IN_LINK_PATH } from "@/constants/shared/routes.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { displayName } from "@/server/features/accounts/display-name.ts";
import { normalizeEmail } from "@/server/features/accounts/email.ts";
import { newToken } from "@/server/features/accounts/emailed-link.ts";
import { invitationCounting } from "@/server/features/accounts/rate-limits.ts";
import { grimoireInvitationEmail } from "@/server/features/grimoires/grimoire-invitation-email.ts";
import { hexSha256 } from "@/server/shared/crypto/hexadecimal.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import {
  EmailError,
  type EmailProblem,
} from "@/server/shared/email/email-failure.ts";
import { sendEmail } from "@/server/shared/email/send-email.ts";
import { logFailure } from "@/server/shared/errors/error-log.ts";

const MS_PER_DAY = 86_400_000;

// What came of inviting an address to a quest:
// - invited: the invitation is pending and its link was emailed; a pending
//   invitation is sent again with a fresh link.
// - unsent: the invitation is pending but its email failed; inviting again
//   resends it.
// - in-quest: the address is the owner's or a member's; nothing changed.
// - limited: the inviter has sent too many invitations lately; nothing
//   changed. Only invitations that go out count, not refused requests.
// - not-found: the quest isn't open to the inviter.
type InviteResult =
  | { readonly kind: "invited" | "unsent" | "in-quest" }
  | { readonly kind: "limited" | "not-found" };

// The parts of saveInvitation's answer. Null accounts belong to an invitation
// that wasn't saved.
interface InvitationRow extends Record<string, unknown> {
  readonly name: string;
  readonly inQuest: boolean;
  // The inviter's invitations this hour, null when this one isn't counted.
  readonly count: number | null;
  readonly inviteeId: UserId | null;
  readonly inviteeState: string | null;
  readonly inviterName: string | null;
  readonly inviterEmail: string;
  // Null when the owner invites.
  readonly ownerName: string | null;
  readonly ownerEmail: string | null;
}

interface Invitation {
  readonly questId: GrimoireId;
  readonly inviter: UserId;
  // Normalized.
  readonly email: string;
  readonly tokenHash: string;
  readonly now: Date;
}

// Saves the invitation with its acceptance link, in one statement, as far as
// its rules allow. An address that is already the owner's or a member's saves
// nothing and counts nothing. An invitation over the inviter's limit is
// counted, and saves nothing else. Otherwise the address's account, invited
// if it has none, gets the invitation, new or replaced. Undefined when the
// quest, which tx has locked, isn't open to the inviter.
//
// The statement can't see an account that another request made for the address
// after it began, so it then saves no invitation. An existing account is never
// updated to find it.
async function saveInvitation(
  tx: Transaction,
  { questId, inviter, email, tokenHash, now }: Invitation,
  increment: SQL,
): Promise<InvitationRow | undefined> {
  const counting = invitationCounting(inviter, now, {
    increment,
    from: sql`quest where not in_quest`,
  });
  const linkExpiresAt = new Date(
    now.getTime() + INVITATION_LINK_LIFETIME_DAYS * MS_PER_DAY,
  );
  const { rows } = await tx.execute<InvitationRow>(sql`
    with existing as (
      select id, account_state from ${users} where email = ${email}
    ),
    quest as (
      select ${quests.id}, ${quests.name}, ${quests.userId} as owner_id,
        exists (
          select from existing
          where existing.id = ${quests.userId} or existing.id in (
            select user_id from ${grimoireMembers} where quest_id = ${quests.id}
          )
        ) as in_quest
      from ${quests}
      where ${and(eq(quests.id, questId), grimoireOpenTo(inviter))}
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
        (quest_id, invitee_id, inviter_id, token_hash, link_expires_at)
      select quest.id, invitee.id, ${inviter}::uuid, ${tokenHash},
        ${linkExpiresAt.toISOString()}::timestamptz
      from quest, invitee
      on conflict (quest_id, invitee_id) do update set
        token_hash = excluded.token_hash,
        link_expires_at = excluded.link_expires_at,
        inviter_id = excluded.inviter_id
      returning invitee_id
    ),
    expired_counts as (${counting.expired})
    select quest.name, quest.in_quest as "inQuest", counted.count,
      invitation.invitee_id as "inviteeId",
      invitee.account_state as "inviteeState",
      inviter.name as "inviterName", inviter.email as "inviterEmail",
      owner.name as "ownerName", owner.email as "ownerEmail"
    from quest
    join ${users} as inviter on inviter.id = ${inviter}
    left join ${users} as owner
      on owner.id = quest.owner_id and owner.id <> inviter.id
    left join counted on true
    left join invitation on true
    left join invitee on invitee.id = invitation.invitee_id
  `);
  return rows[0];
}

// Locks the quest and saves the invitation. When another request makes the
// address's account at the same time, this tries once more, without counting
// the invitation again, and then finds the account. "missing" when the quest
// isn't open to the inviter.
function lockAndSaveInvitation(
  invitation: Invitation,
): Promise<InvitationRow | "missing"> {
  return writeTransaction("invite to quest", async (tx) => {
    const { inviter, questId } = invitation;
    if ((await lockGrimoires(tx, inviter, [questId])) === "missing") {
      return "missing";
    }
    const saved = await saveInvitation(tx, invitation, sql`1`);
    if (saved?.inviteeId !== null || !isAllowed(saved)) {
      return saved ?? "missing";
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

// Invites the address to the quest, as inviter, and emails the invitee an
// acceptance link at origin. Creates an invited account for an address
// with none. See InviteResult.
async function inviteToGrimoire(
  inviter: UserId,
  request: {
    readonly questId: GrimoireId;
    readonly email: string;
    readonly origin: string;
  },
  now: Date,
): Promise<InviteResult> {
  const { questId, origin } = request;
  const email = normalizeEmail(request.email);
  const token = newToken();
  const tokenHash = await hexSha256(token);
  const saved = await lockAndSaveInvitation({
    questId,
    inviter,
    email,
    tokenHash,
    now,
  });
  if (saved === "missing") {
    return { kind: "not-found" };
  }
  if (saved.inQuest) {
    return { kind: "in-quest" };
  }
  const { inviteeId } = saved;
  if (inviteeId === null) {
    return { kind: "limited" };
  }
  expireReads({ accounts: [inviteeId], quests: [questId] });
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
        idempotencyKey: `quest-invitation/${tokenHash}`,
      }),
    );
  } catch (error) {
    logFailure(
      "email-error",
      emailProblem(error),
      "send quest invitation",
      error,
    );
    return { kind: "unsent" };
  }
  return { kind: "invited" };
}

export type { InviteResult };
export { inviteToGrimoire };
