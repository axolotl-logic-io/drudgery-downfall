import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  signInAs,
  signInWithLink,
} from "@/server/features/accounts/sessions.ts";
import {
  completeSignIn,
  type SignUpDetails,
} from "@/server/features/accounts/sign-in-writes.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import { acceptInvitationLink } from "@/server/features/grimoires/invitation-answer-writes.ts";

type LinkAuthentication =
  | { readonly kind: "invalid" | "needs-name" }
  | {
      readonly kind: "authenticated";
      readonly userId: UserId;
      readonly grimoireId?: GrimoireId;
    };

// Signs this browser in as the holder of an unexpired emailed link. A grimoire
// invitation's acceptance link also accepts that invitation and opens its
// grimoire. Sign-up, for an address with no account or an invited one,
// completes only with a valid name, and a name that isn't valid leaves the
// link unused. A time zone Postgres doesn't know saves as UTC.
async function authenticateEmailedLink(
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
      grimoireId: invitation.grimoireId,
    };
  }
  if (invitation.kind === "missing") {
    return { kind: "invalid" };
  }
  const { link } = invitation;
  if (link.needsName && checkUserName(details.name).kind !== "valid") {
    return { kind: "needs-name" };
  }
  const userId = await signInWithLink(token);
  if (
    userId === undefined ||
    (await completeSignIn(userId, details, link.needsName)) === "missing"
  ) {
    return { kind: "invalid" };
  }
  return { kind: "authenticated", userId };
}

export { authenticateEmailedLink };
