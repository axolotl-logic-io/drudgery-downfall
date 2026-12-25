import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  signInAs,
  signInWithLink,
} from "@/server/features/accounts/sessions.ts";
import {
  type SignUpDetails,
  signUpWithLink,
} from "@/server/features/accounts/sign-in-writes.ts";
import { acceptInvitationLink } from "@/server/features/grimoires/invitation-answer-writes.ts";

type LinkAuthentication =
  | { readonly kind: "invalid" | "needs-name" }
  | {
      readonly kind: "authenticated";
      readonly userId: UserId;
      readonly grimoireId?: GrimoireId;
    };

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
  if (link.needsName) {
    if (details.name.kind !== "valid") {
      return { kind: "needs-name" };
    }
    await signUpWithLink(token, details, now);
  }
  const userId = await signInWithLink(token);
  if (userId === undefined) {
    return { kind: "invalid" };
  }
  return { kind: "authenticated", userId };
}

export { authenticateEmailedLink };
