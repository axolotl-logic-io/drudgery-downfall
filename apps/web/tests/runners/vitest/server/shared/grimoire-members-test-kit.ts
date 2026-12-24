// Grimoire invitations whose acceptance link a server test reads from the email
// the invitation sent.
import type { User } from "@/domain/features/accounts/user.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { invite } from "../../../../shared/stored-members-test-kit.ts";
import { emailLinkToken, emailSentTo } from "./sign-in-link-test-kit.ts";

// Invites the address and reads the acceptance link from the delivered email.
async function emailedInvitationToken(
  inviter: User,
  grimoireId: GrimoireId,
  email: string,
): Promise<string> {
  return emailLinkToken(
    await emailSentTo(email, () => invite(inviter, grimoireId, email)),
  );
}

export { emailedInvitationToken };
