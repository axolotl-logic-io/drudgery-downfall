// Whose emailed link a token is, for continuing from it.

import { and, eq, gt, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  LINK_EMAIL,
  signInLinkIdentifier,
} from "@/server/features/accounts/better-auth.ts";
import {
  isUnexpiredLink,
  SIGN_IN_LINK_FIELDS,
  type SignInLink,
  signInLinkOf,
} from "@/server/features/accounts/sign-in-link-reads.ts";
import { hexSha256 } from "@/server/shared/crypto.ts";
import { unsavedFighters } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// The unexpired links that hold a token: at most one of the two.
interface EmailedLink {
  // Whom a grimoire invitation's acceptance link invites.
  readonly inviteeId: UserId | undefined;
  // The invitee, when they have fights to save first.
  readonly fighters: readonly UserId[];
  readonly signInLink: SignInLink | undefined;
}

// The links that hold token, a well-formed one, in one query whichever kind
// it is. It locks an invitee's account until tx finishes, so two accepts for
// one invitee wait for each other, before either locks a grimoire or an
// invitation. The invitation can go, or get another link, while this waits, so
// the write that accepts it must check it again.
async function findEmailedLink(
  tx: Transaction,
  token: string,
  now: Date,
): Promise<EmailedLink> {
  const invitation = tx.$with("invitation").as(
    tx
      .select({ inviteeId: grimoireInvitations.inviteeId })
      .from(grimoireInvitations)
      .innerJoin(users, eq(users.id, grimoireInvitations.inviteeId))
      .where(
        and(
          eq(grimoireInvitations.tokenHash, hexSha256(token)),
          gt(grimoireInvitations.linkExpiresAt, now),
        ),
      )
      .for("no key update", { of: users }),
  );
  const [found] = await tx
    .with(invitation)
    .select({
      inviteeId: invitation.inviteeId,
      fighters: unsavedFighters(sql`select ${invitation.inviteeId}`),
      ...SIGN_IN_LINK_FIELDS,
    })
    .from(sql`(select) as link`)
    .leftJoin(invitation, sql`true`)
    .leftJoin(verifications, isUnexpiredLink(signInLinkIdentifier(token), now))
    .leftJoin(users, eq(users.email, LINK_EMAIL));
  return {
    inviteeId: found?.inviteeId ?? undefined,
    fighters: found?.fighters ?? [],
    signInLink: signInLinkOf(found),
  };
}

export { findEmailedLink };
