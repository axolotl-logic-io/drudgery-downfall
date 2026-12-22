// Invites an address to a quest by email.
//
// Inviting an address with no account creates an invited account for it at once
// (src/server/db/features/accounts/users-writes.ts), and every later invitation
// to the address uses that account. Each invitation is emailed with an
// acceptance link of its own, which works for INVITATION_LINK_LIFETIME_DAYS and
// only once (src/server/db/features/grimoires/invitation-answers.ts).

import { and, eq, exists, inArray, or } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { hashToken, newToken } from "@/server/auth/emailed-link.ts";
import { countGrimoireInvitation } from "@/server/db/features/accounts/rate-limits.ts";
import { findOrInviteAccount } from "@/server/db/features/accounts/users-writes.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { lockGrimoires } from "@/server/db/shared/grimoire-write-lock.ts";
import { grimoireOpenTo } from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/db/tables/grimoire-members.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { users } from "@/server/db/tables/users.ts";
import { grimoireInvitationEmail } from "@/server/email/features/grimoires/grimoire-invitation-email.ts";
import {
  EmailError,
  type EmailProblem,
} from "@/server/email/shared/email-failure.ts";
import { sendEmail } from "@/server/email/shared/send-email.ts";
import { logEmailFailure } from "@/server/infrastructure/errors/error-log.ts";
import { INVITATION_LINK_LIFETIME_DAYS } from "@/shared/constants/grimoires.ts";
import { SIGN_IN_LINK_PATH } from "@/shared/constants/routes.ts";
import { displayName } from "@/shared/rules/accounts/display-name.ts";
import { normalizeEmail } from "@/shared/text/accounts/email.ts";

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

// What inviteToGrimoire's transaction saved: a pending invitation with its
// new link, ready to email, or an answer with nothing to send.
type SavedInvitation =
  | {
      readonly kind: "pending";
      readonly inviteeId: UserId;
      readonly grimoireName: string;
      readonly invitedBy: string;
      // The owner's display name when someone else invites.
      readonly owner: string | undefined;
      // Whether the invitee's account is an invited one, not signed up.
      readonly invitedAccount: boolean;
      readonly token: string;
      readonly tokenHash: string;
    }
  | { readonly kind: "in-quest" | "limited" };

// The locked quest as inviter sees it, with whether the normalized address is
// already the account of its owner or of one of its members. Looks the address
// up without creating an account for it. Undefined when the quest isn't open
// to inviter.
async function readQuestFor(
  tx: Transaction,
  inviter: UserId,
  questId: GrimoireId,
  email: string,
): Promise<
  | {
      readonly name: string;
      readonly ownerId: string;
      readonly person: string | null;
    }
  | undefined
> {
  const membership = tx
    .select({ userId: grimoireMembers.userId })
    .from(grimoireMembers)
    .where(
      and(
        eq(grimoireMembers.questId, quests.id),
        eq(grimoireMembers.userId, users.id),
      ),
    );
  const [quest] = await tx
    .select({ name: quests.name, ownerId: quests.userId, person: users.id })
    .from(quests)
    .leftJoin(
      users,
      and(
        eq(users.email, email),
        or(eq(users.id, quests.userId), exists(membership)),
      ),
    )
    .where(and(eq(quests.id, questId), grimoireOpenTo(inviter)));
  return quest;
}

// The people on an invitation, read together within the transaction.
async function invitationAccounts(
  tx: Transaction,
  ids: {
    readonly inviter: UserId;
    readonly owner: typeof users.$inferSelect.id;
    readonly invitee: UserId;
  },
): Promise<{
  readonly invitedBy: string;
  readonly owner: string | undefined;
  readonly invitedAccount: boolean;
}> {
  const rows = await tx
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      accountState: users.accountState,
    })
    .from(users)
    .where(inArray(users.id, [ids.inviter, ids.owner, ids.invitee]));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const inviter = byId.get(ids.inviter);
  const invitee = byId.get(ids.invitee);
  let ownerName: string | undefined;
  if (ids.owner !== ids.inviter) {
    const owner = byId.get(ids.owner);
    ownerName = displayName(owner?.name ?? null, owner?.email ?? "");
  }
  return {
    invitedBy: displayName(inviter?.name ?? null, inviter?.email ?? ""),
    owner: ownerName,
    invitedAccount: invitee?.accountState === "invited",
  };
}

// Creates or replaces the pending invitation and its acceptance link.
async function savePendingInvitation(
  tx: Transaction,
  invitation: {
    readonly questId: GrimoireId;
    readonly inviteeId: UserId;
    readonly inviterId: UserId;
  },
  tokenHash: string,
  now: Date,
): Promise<void> {
  const linkExpiresAt = new Date(
    now.getTime() + INVITATION_LINK_LIFETIME_DAYS * MS_PER_DAY,
  );
  await tx
    .insert(grimoireInvitations)
    .values({ ...invitation, tokenHash, linkExpiresAt })
    .onConflictDoUpdate({
      target: [grimoireInvitations.questId, grimoireInvitations.inviteeId],
      set: { tokenHash, linkExpiresAt, inviterId: invitation.inviterId },
    });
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
  const saved = await writeTransaction(
    "invite to quest",
    async (tx): Promise<SavedInvitation | "missing"> => {
      if ((await lockGrimoires(tx, inviter, [questId])) === "missing") {
        return "missing";
      }
      const quest = await readQuestFor(tx, inviter, questId, email);
      if (quest === undefined) {
        return "missing";
      }
      if (quest.person !== null) {
        return { kind: "in-quest" };
      }
      // Only an invitation that would go out counts against the limit.
      if ((await countGrimoireInvitation(tx, inviter, now)) === "limited") {
        return { kind: "limited" };
      }
      const inviteeId = await findOrInviteAccount(tx, email);
      const token = newToken();
      const [tokenHash, accounts] = await Promise.all([
        hashToken(token),
        invitationAccounts(tx, {
          inviter,
          owner: quest.ownerId,
          invitee: inviteeId,
        }),
      ]);
      await savePendingInvitation(
        tx,
        { questId, inviteeId, inviterId: inviter },
        tokenHash,
        now,
      );
      return {
        kind: "pending",
        inviteeId,
        grimoireName: quest.name,
        ...accounts,
        token,
        tokenHash,
      };
    },
  );
  if (saved === "missing") {
    return { kind: "not-found" };
  }
  if (saved.kind !== "pending") {
    return saved;
  }
  expireReads({ accounts: [saved.inviteeId], quests: [questId] });
  const url = new URL(SIGN_IN_LINK_PATH, origin);
  url.searchParams.set("token", saved.token);
  try {
    await sendEmail(
      grimoireInvitationEmail({
        to: email,
        url: url.href,
        grimoireName: saved.grimoireName,
        invitedBy: saved.invitedBy,
        owner: saved.owner,
        invitedAccount: saved.invitedAccount,
        idempotencyKey: `quest-invitation/${saved.tokenHash}`,
      }),
    );
  } catch (error) {
    logEmailFailure(emailProblem(error), "send quest invitation", error);
    return { kind: "unsent" };
  }
  return { kind: "invited" };
}

export type { InviteResult };
export { inviteToGrimoire };
