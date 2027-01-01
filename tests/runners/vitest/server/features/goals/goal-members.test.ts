import { describe, expect, test } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import {
  listGoals,
  listPendingGoals,
} from "#tests/runners/vitest/server/shared/goal-list-test-kit.ts";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { MOTIVATION } from "#tests/shared/create-goal-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import {
  accountOf,
  addInvitee,
  addMember,
  ownerWithTwoGoals,
  sharedGoal,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testAddress, testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeGoalAction } from "@/actions/features/goals/change-goal-action.ts";
import { changeGoalStatusAction } from "@/actions/features/goals/goal-actions.ts";
import {
  inviteToGoalAction,
  removeFromGoalAction,
} from "@/actions/features/goals/membership-actions.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { saveUserName } from "@/server/features/accounts/user-writes.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { readGoalsPage } from "@/server/features/goals/goals-page-reads.ts";
import { removeFromGoal } from "@/server/features/goals/membership-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { GOALS_PATH } from "@/shared/constants/routes.ts";

function sharingOf(goals: readonly Goal[], id: string): unknown {
  return goals.find((goal) => goal.id === id)?.sharing;
}

describe("how a goal is shared, wherever goals are listed", () => {
  test("the owner's goal with members is shared, a member sees its owner, and private goals stay unmarked", async () => {
    const { owner, first, second } = await ownerWithTwoGoals();
    const member = await testUser();
    await saveUserName(owner.id, "Rowan Owner");
    await addMember(owner, first.id, member);
    const own = await testData(member).goal();

    const { tasks } = await startingPassages(member.id, first.id);

    await expect(
      writePassageContents(member.id, first.id, tasks.id, {
        kind: "add",
        text: "Sketch the shared goal",
      }),
    ).resolves.toMatchObject({ kind: "saved" });

    const [ownerGoals, memberGoals, memberIndex] = await Promise.all([
      listGoals(owner.id),
      listGoals(member.id),
      readGoalsPage(member.id),
    ]);

    expect(sharingOf(ownerGoals, first.id)).toStrictEqual({
      kind: "shared",
    });
    expect(sharingOf(ownerGoals, second.id)).toStrictEqual({
      kind: "private",
    });
    expect(sharingOf(memberGoals, first.id)).toStrictEqual({
      kind: "joined",
      owner: "Rowan Owner",
    });
    expect(sharingOf(memberGoals, own.id)).toStrictEqual({
      kind: "private",
    });
    expect(memberIndex.goals[0]).toMatchObject({
      id: first.id,
      sharing: { kind: "joined", owner: "Rowan Owner" },
    });
  });
});

describe("goal members", () => {
  test("a member can rename and delete the goal, invite people and remove other members, but not its owner", async () => {
    const { owner, member, goal } = await sharedGoal();
    const other = await testUser();
    await addMember(owner, goal.id, other);
    const name = "Shared work";
    const email = testAddress();
    await signIn(member);

    await expect(
      changeGoalAction(formOf({ goalId: goal.id, name, motivation: MOTIVATION })),
    ).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(
      changeGoalStatusAction({
        goalId: goal.id,
        status: "deleted",
      }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({
      name,
      status: "deleted",
    });
    await expect(inviteToGoalAction({ goalId: goal.id, email })).resolves.toMatchObject({
      kind: "saved",
    });

    const invitee = await accountOf(email);

    await expect(listPendingGoals(invitee.id)).resolves.toMatchObject([{ goalId: goal.id }]);
    await expect(
      removeFromGoalAction({ goalId: goal.id, person: owner.id }),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(getGoal(owner.id, goal.id)).resolves.toBeDefined();
    await expect(
      removeFromGoalAction({ goalId: goal.id, person: other.id }),
    ).resolves.toStrictEqual({ kind: "saved", removed: "member" });
    await expect(getGoal(other.id, goal.id)).resolves.toBeUndefined();
  });

  test("someone who leaves opens Goals, and withdrawing an invitation says so", async () => {
    const { owner, member, goal } = await sharedGoal();
    const invitee = await testUser();
    await addInvitee(owner, goal.id, invitee);
    await signIn(member);

    await expect(
      removeFromGoalAction({ goalId: goal.id, person: invitee.id }),
    ).resolves.toStrictEqual({ kind: "saved", removed: "invitation" });
    await expectRedirect(
      () =>
        removeFromGoalAction({
          goalId: goal.id,
          person: member.id,
        }),
      GOALS_PATH,
    );
    await expect(getGoal(member.id, goal.id)).resolves.toBeUndefined();
  });

  test("a removal that comes again finds nothing to change", async () => {
    const { owner, member, goal } = await sharedGoal();
    const removal = { goalId: goal.id, person: member.id };
    await removeFromGoal(owner.id, removal);

    await expect(removeFromGoal(owner.id, removal)).resolves.toStrictEqual({ kind: "missing" });
  });

  test("removing or inviting when it is too late refreshes what the member sees", async () => {
    const { owner, member, goal } = await sharedGoal();
    await removeFromGoal(owner.id, {
      goalId: goal.id,
      person: member.id,
    });
    const own = await testData(member).goal();
    await signIn(member);

    await expect(
      doesWriteExpireRead(
        () => getGoal(member.id, own.id),
        () =>
          removeFromGoalAction({
            goalId: goal.id,
            person: owner.id,
          }),
      ),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(
        () => getGoal(member.id, own.id),
        () =>
          inviteToGoalAction({
            goalId: goal.id,
            email: testAddress(),
          }),
      ),
    ).resolves.toBe(true);
  });

  test("malformed requests are answered", async () => {
    await signIn(await testUser());

    await expect(removeFromGoalAction(sentRequest({ goalId: "fox" }))).resolves.toMatchObject({
      kind: "problem",
    });
    await expect(
      inviteToGoalAction(sentRequest({ goalId: "fox", email: testAddress() })),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("goal.unavailable"),
    });
  });
});
