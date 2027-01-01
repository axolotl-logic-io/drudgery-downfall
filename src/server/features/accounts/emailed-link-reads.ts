import { eq, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { LINK_EMAIL, signInLinkIdentifier } from "@/server/features/accounts/better-auth.ts";
import {
  isUnexpiredLink,
  SIGN_IN_LINK_FIELDS,
  type SignInLink,
  signInLinkOf,
} from "@/server/features/accounts/sign-in-link-reads.ts";
import { invitationWithLink } from "@/server/features/goals/invitation-link.ts";
import { unsavedFighters } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { goalInvitations } from "@/server/shared/db/tables/goal-members.ts";
import { verifications } from "@/server/shared/db/tables/sessions.ts";
import { users } from "@/server/shared/db/tables/users.ts";

interface EmailedLink {
  readonly inviteeId: UserId | undefined;
  readonly fighters: readonly UserId[];
  readonly signInLink: SignInLink | undefined;
}

async function findEmailedLink(tx: Transaction, token: string, now: Date): Promise<EmailedLink> {
  const invitation = tx
    .$with("invitation")
    .as(
      tx
        .select({ inviteeId: goalInvitations.inviteeId })
        .from(goalInvitations)
        .innerJoin(users, eq(users.id, goalInvitations.inviteeId))
        .where(invitationWithLink(token, now))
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
