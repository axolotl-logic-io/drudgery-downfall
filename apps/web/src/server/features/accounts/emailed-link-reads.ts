// Whose emailed link a token is, for continuing from it.

import { and, eq, gt, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  signInLinkAddress,
  signInLinkIdentifier,
} from "@/server/features/accounts/better-auth.ts";
import { hashToken } from "@/server/features/accounts/emailed-link.ts";
import {
  LINK_EMAIL,
  type SignInLink,
} from "@/server/features/accounts/sign-in-link-reads.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { grimoireInvitations } from "@/server/shared/db/tables/grimoire-members.ts";
import { verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { parseUserId } from "@/shared/text/ids.ts";

// The unexpired links that hold a token: at most one of the two.
interface EmailedLink {
  // Whom a quest invitation's acceptance link invites.
  readonly inviteeId: UserId | undefined;
  readonly signInLink: SignInLink | undefined;
}

// The links that hold token, a well-formed one, in one query whichever kind
// it is. It locks an invitee's account until tx finishes: deleting an account
// locks it before its invitations, so accepting one does too. The invitation
// can go, or get another link, while this waits, so the write that accepts it
// must check it again.
async function findEmailedLink(
  tx: Transaction,
  token: string,
  now: Date,
): Promise<EmailedLink> {
  const [tokenHash, identifier] = await Promise.all([
    hashToken(token),
    signInLinkIdentifier(token),
  ]);
  const invitation = tx.$with("invitation").as(
    tx
      .select({ inviteeId: grimoireInvitations.inviteeId })
      .from(grimoireInvitations)
      .innerJoin(users, eq(users.id, grimoireInvitations.inviteeId))
      .where(
        and(
          eq(grimoireInvitations.tokenHash, tokenHash),
          gt(grimoireInvitations.linkExpiresAt, now),
        ),
      )
      .for("no key update", { of: users }),
  );
  const signIn = tx.$with("sign_in").as(
    tx
      .select({ value: verifications.value, accountState: users.accountState })
      .from(verifications)
      .leftJoin(users, eq(users.email, LINK_EMAIL))
      .where(
        and(
          eq(verifications.identifier, identifier),
          gt(verifications.expiresAt, now),
        ),
      ),
  );
  const [found] = await tx
    .with(invitation, signIn)
    .select({
      inviteeId: invitation.inviteeId,
      value: signIn.value,
      accountState: signIn.accountState,
    })
    .from(sql`(select) as link`)
    .leftJoin(invitation, sql`true`)
    .leftJoin(signIn, sql`true`);
  let signInLink: SignInLink | undefined;
  if (signInLinkAddress(found?.value ?? "") !== undefined) {
    signInLink = { needsName: found?.accountState !== "signed_up" };
  }
  return { inviteeId: parseUserId(found?.inviteeId ?? ""), signInLink };
}

export { findEmailedLink };
