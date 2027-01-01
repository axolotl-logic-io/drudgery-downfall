import { t } from "#tests/shared/site-text.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { findUserByEmail, testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { answerInvitation } from "@/server/features/goals/invitation-answer-writes.ts";
import { type InviteResult, inviteToGoal } from "@/server/features/goals/invitation-writes.ts";
import { removeFromGoal } from "@/server/features/goals/membership-writes.ts";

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

async function addRemovedMember(owner: User, goalId: GoalId, user: User): Promise<void> {
  await addMember(owner, goalId, user);
  const outcome = await removeFromGoal(owner.id, {
    goalId,
    person: user.id,
  });
  if (outcome.kind !== "saved") {
    throw new Error("The member wasn't removed");
  }
}

async function ownerWithTwoGoals(): Promise<{
  readonly owner: User;
  readonly first: Goal;
  readonly second: Goal;
}> {
  const owner = await testUser();
  const data = testData(owner);
  const [first, second] = await Promise.all([data.goal(), data.goal()]);
  return { owner, first, second };
}

async function sharedGoal(name?: string): Promise<{
  readonly owner: User;
  readonly member: User;
  readonly goal: Goal;
}> {
  const [owner, member] = await Promise.all([testUser(), testUser()]);
  const goal = await testData(owner).goal(name);
  await addMember(owner, goal.id, member);
  return { owner, member, goal };
}

export {
  accountOf,
  addInvitee,
  addMember,
  addRemovedMember,
  invite,
  ownerWithTwoGoals,
  sharedGoal,
};
