import type { User } from "@/domain/features/accounts/user.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { answerInvitation } from "@/server/features/goals/invitation-answer-writes.ts";
import { type InviteResult, inviteToGoal } from "@/server/features/goals/invitation-writes.ts";
import { t } from "./site-text.ts";
import { findUserByEmail } from "./users.ts";

const SITE = "http://localhost:3494";

function invite(inviter: User, goalId: GoalId, email: string): Promise<InviteResult> {
  return inviteToGoal(t, inviter.id, { goalId, email, origin: SITE }, new Date());
}

async function accountOf(email: string): Promise<User> {
  const user = await findUserByEmail(email);
  if (user === undefined) {
    throw new Error(`${email} has no account`);
  }
  return user;
}

async function addInvitee(owner: User, goalId: GoalId, user: User): Promise<void> {
  const invited = await invite(owner, goalId, user.email);
  if (invited.kind !== "invited") {
    throw new Error(`Inviting answered ${invited.kind}`);
  }
}

async function addMember(owner: User, goalId: GoalId, user: User): Promise<void> {
  await addInvitee(owner, goalId, user);
  if ((await answerInvitation(user.id, goalId, "accept")).kind !== "saved") {
    throw new Error("The member's invitation wasn't accepted");
  }
}

export { accountOf, addInvitee, addMember, invite };
