import { invite } from "#tests/shared/stored-members-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { emailLinkToken, emailSentTo } from "./sign-in-link-test-kit.ts";

async function emailedInvitationToken(
  inviter: User,
  goalId: GoalId,
  email: string,
): Promise<string> {
  return emailLinkToken(await emailSentTo(email, () => invite(inviter, goalId, email)));
}

export { emailedInvitationToken };
