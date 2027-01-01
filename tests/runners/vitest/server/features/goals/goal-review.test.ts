import { describe, expect, test } from "vitest";
import { expectRedirect } from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { siteHtml } from "#tests/runners/vitest/server/shared/page-html-test-kit.tsx";
import {
  savedAction,
  takeSavedActions,
} from "#tests/runners/vitest/server/shared/saved-actions-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { MOTIVATION } from "#tests/shared/create-goal-test-kit.ts";
import { fillGoals } from "#tests/shared/fill-goals-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { reviewGoalsAction } from "@/actions/features/goals/review-goals-action.ts";
import HomePage from "@/app/page.tsx";
import ReviewPage from "@/app/review/page.tsx";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { GOAL_NAME } from "@/domain/features/goals/goal-name.ts";
import type { GoalStatus } from "@/domain/features/goals/goal-status.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { readGoalStanding, readGoalsToReview } from "@/server/features/goals/goal-review-reads.ts";
import { changeGoalDetails } from "@/server/features/goals/goal-writes.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { HOME_PATH, REVIEW_PATH } from "@/shared/constants/routes.ts";

interface Choice {
  readonly goalId: GoalId;
  readonly status: GoalStatus;
  readonly motivation: string;
}

function keep({ id }: Pick<Goal, "id">, motivation = MOTIVATION): Choice {
  return { goalId: id, status: "active", motivation };
}

async function overLimit(): Promise<{
  readonly user: User;
  readonly last: Goal;
  readonly others: readonly Goal[];
}> {
  const user = await testUser();
  const made = await fillGoals(user, ACTIVE_GOALS_MAX + 1);
  const last = made.at(-1);
  requireTestCondition(last !== undefined, "The goals were made");
  await signIn(user);
  return { user, last, others: made.slice(0, -1) };
}

function openHome(): Promise<unknown> {
  return HomePage();
}

describe("the review of goals", () => {
  test("isn't needed with five goals that have a why", async () => {
    const user = await testUser();
    await fillGoals(user);
    await signIn(user);

    await expect(readGoalStanding(user.id)).resolves.toStrictEqual({
      active: ACTIVE_GOALS_MAX,
      needsReview: false,
    });
    await expectRedirect(() => ReviewPage(), HOME_PATH);
  });

  test("takes the place of Home with six active goals, and shows each one", async () => {
    const { last, others } = await overLimit();

    await expectRedirect(openHome, REVIEW_PATH);

    const html = siteHtml(await ReviewPage());
    for (const { name } of [last, ...others]) {
      expect(html).toContain(name);
    }
  });

  test("is needed for an active goal without a why", async () => {
    const user = await testUser();
    const goal = await testData(user).goal();
    await changeGoalDetails(user.id, goal.id, {
      name: GOAL_NAME.parse(goal.name),
      motivation: "",
    });

    await expect(readGoalStanding(user.id)).resolves.toMatchObject({ needsReview: true });
  });

  test("counts what each goal holds", async () => {
    const user = await testUser();
    const data = testData(user);
    const goal = await data.goal("Fox den");
    await data.task(goal, "Dig");
    await data.task(goal, "Sweep");
    await data.task(goal, "Patrol", "daily");

    await expect(readGoalsToReview(user.id)).resolves.toStrictEqual([
      {
        id: goal.id,
        name: "Fox den",
        motivation: MOTIVATION,
        tasks: 2,
        habits: 1,
        tallies: 0,
        essays: 0,
        lists: 0,
      },
    ]);
  });

  test("saves every choice, and then Home opens", async () => {
    const { user, last, others } = await overLimit();
    const choices = [
      ...others.map((goal) => keep(goal, "A new why.")),
      { goalId: last.id, status: "postponed" as const, motivation: "" },
    ];

    await expectRedirect(() => reviewGoalsAction({ choices }), HOME_PATH);

    await expect(readGoalStanding(user.id)).resolves.toStrictEqual({
      active: ACTIVE_GOALS_MAX,
      needsReview: false,
    });
    await expect(getGoal(user.id, last.id)).resolves.toMatchObject({
      status: "postponed",
      motivation: MOTIVATION,
    });
    for (const { id } of others) {
      await expect(getGoal(user.id, id)).resolves.toMatchObject({ motivation: "A new why." });
    }
    await expect(takeSavedActions(user)).resolves.toStrictEqual([
      savedAction("goal.review", "saved"),
    ]);
  });

  test("refuses to keep six, and changes none of them", async () => {
    const { user, last, others } = await overLimit();

    await expect(
      reviewGoalsAction({ choices: [last, ...others].map((goal) => keep(goal, "A new why.")) }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalStatus.limited", { max: ACTIVE_GOALS_MAX }),
    });
    await expect(getGoal(user.id, last.id)).resolves.toMatchObject({ motivation: MOTIVATION });
  });

  test("counts active goals that the choices leave out", async () => {
    const { last } = await overLimit();

    await expect(reviewGoalsAction({ choices: [keep(last)] })).resolves.toMatchObject({
      kind: "problem",
    });
  });

  test("leaves a shared goal active for its other members", async () => {
    const { owner, member, goal } = await sharedGoal();
    await fillGoals(owner);
    await fillGoals(member);
    await signIn(owner);
    const rest = (await readGoalsToReview(owner.id)).filter(({ id }) => id !== goal.id);

    await expectRedirect(
      () =>
        reviewGoalsAction({
          choices: [
            { goalId: goal.id, status: "postponed", motivation: "" },
            ...rest.map((other) => keep(other)),
          ],
        }),
      HOME_PATH,
    );
    await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({ status: "postponed" });
    await expect(getGoal(member.id, goal.id)).resolves.toMatchObject({ status: "active" });
  });
});
