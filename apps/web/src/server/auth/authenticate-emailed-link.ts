import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { signInAs, signInWithLink } from "@/server/auth/sessions.ts";
import { readSignInLink } from "@/server/db/features/accounts/sign-in-link-reads.ts";
import {
  completeSignUp,
  type SignUpDetails,
} from "@/server/db/features/accounts/users-writes.ts";
import { ensureLife } from "@/server/db/features/grimoires/grimoire-writes.ts";
import { acceptInvitationLink } from "@/server/db/features/grimoires/invitation-answers.ts";
import { checkUserName } from "@/shared/rules/accounts/user-name.ts";

type LinkAuthentication =
  | { readonly kind: "invalid" | "needs-name" }
  | {
      readonly kind: "authenticated";
      readonly userId: UserId;
      readonly questId?: GrimoireId;
    };

// Signs this browser in as the holder of an unexpired emailed link. A quest
// invitation's acceptance link also accepts that invitation and opens its
// quest. Sign-up, for an address with no account or an invited one,
// completes only with a valid name, and a name that isn't valid leaves the
// link unused. A time zone Postgres doesn't know saves as UTC.
async function authenticateLink(
  token: string,
  details: SignUpDetails,
  now: Date,
): Promise<LinkAuthentication> {
  const invitation = await acceptInvitationLink(token, now, details);
  if (invitation.kind === "needs-name") {
    return { kind: "needs-name" };
  }
  if (invitation.kind === "accepted") {
    await signInAs(invitation.userId);
    return {
      kind: "authenticated",
      userId: invitation.userId,
      questId: invitation.questId,
    };
  }
  const link = await readSignInLink(token, now);
  if (link === undefined) {
    return { kind: "invalid" };
  }
  if (link.needsName && checkUserName(details.name).kind !== "valid") {
    return { kind: "needs-name" };
  }
  const userId = await signInWithLink(token);
  if (
    userId === undefined ||
    (link.needsName && (await completeSignUp(userId, details)) !== "signed-up")
  ) {
    return { kind: "invalid" };
  }
  return { kind: "authenticated", userId };
}

// Authenticates the holder of an unexpired emailed link, as
// authenticateLink, and makes their Life unless they have one, so every
// signed-in user has a Life before any page reads it.
async function authenticateEmailedLink(
  token: string,
  details: SignUpDetails,
  now: Date,
): Promise<LinkAuthentication> {
  const authentication = await authenticateLink(token, details, now);
  if (authentication.kind === "authenticated") {
    await ensureLife(authentication.userId);
  }
  return authentication;
}

export { authenticateEmailedLink };
