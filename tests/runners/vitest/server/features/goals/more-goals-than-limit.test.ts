import { describe, expect, test, vi } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { siteHtml } from "#tests/runners/vitest/server/shared/page-html-test-kit.tsx";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { MOTIVATION } from "#tests/shared/create-goal-test-kit.ts";
import { fillGoals } from "#tests/shared/fill-goals-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeGoalAction } from "@/actions/features/goals/change-goal-action.ts";
import { changeGoalStatusAction } from "@/actions/features/goals/goal-actions.ts";
import { changeHomePinAction } from "@/actions/features/home/home-pin-actions.ts";
import NewGoalRoute from "@/app/goals/new/page.tsx";
import GoalsPage from "@/app/goals/page.tsx";
import HomeRoute from "@/app/page.tsx";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { readActiveGoalCount } from "@/server/features/goals/active-goal-reads.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { readHome } from "@/server/features/home/home-reads.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";
import { goalRoute } from "@/web/features/goals/goal-route.tsx";

vi.mock(import("next/navigation"), async (importOriginal) => {
  const { usePathname, useRouter, useSearchParams } = await import(
    "#tests/runners/vitest/shared/router-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    usePathname,
    useRouter,
    useSearchParams,
  };
});

const OVER_LIMIT = ACTIVE_GOALS_MAX + 1;
const LIMITED = t("goalStatus.limited", { max: ACTIVE_GOALS_MAX });

interface OverLimit {
  readonly user: User;
  readonly all: readonly Goal[];
  readonly goal: Goal;
}

/** Someone with one active goal more than the limit, from before there was one. */
async function overLimit(): Promise<OverLimit> {
  const user = await testUser();
  const all = await fillGoals(user, OVER_LIMIT);
  const [goal] = all;
  requireTestCondition(goal !== undefined, "The goals were made");
  await signIn(user);
  return { user, all, goal };
}

describe("someone with more active goals than the limit", () => {
  test("sees every goal on Home and Goals, and opens one", async () => {
    const { user, all, goal } = await overLimit();
    await changeHomePinAction({ kind: "pin", id: "inbox", pinned: true });
    const home = siteHtml(await HomeRoute());
    const { goals, taskPassages } = await readHome(user.id);
    const goalsPage = siteHtml(
      await GoalsPage({ params: Promise.resolve({}), searchParams: Promise.resolve({}) }),
    );

    for (const { name } of all) {
      expect(goalsPage).toContain(name);
    }
    expect(home).toContain(t("home.addTask"));
    expect(goals).toHaveLength(OVER_LIMIT);
    expect(taskPassages.choices).toHaveLength(OVER_LIMIT);
    expect(goalsPage).toContain(
      t("goalsPage.activeCount", { count: OVER_LIMIT, max: ACTIVE_GOALS_MAX }),
    );
    expect(siteHtml(await goalRoute({ goalId: goal.id, query: {} }))).toContain(MOTIVATION);
  });

  test("learns on New goal that they have too many to start another", async () => {
    await overLimit();
    const html = siteHtml(await NewGoalRoute());

    expect(html).toContain(LIMITED);
    expect(html).not.toContain(t("newGoal.start"));
  });

  test("edits a goal, which stays active", async () => {
    const { user, goal } = await overLimit();

    await expect(
      changeGoalAction(formOf({ goalId: goal.id, name: "Fox den", motivation: MOTIVATION })),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(getGoal(user.id, goal.id)).resolves.toMatchObject({
      name: "Fox den",
      status: "active",
    });
  });

  test.for(["postponed", "completed"] as const)(
    "makes one %s, and can't make it active again without room",
    async (status) => {
      const { user, goal } = await overLimit();

      await expect(changeGoalStatusAction({ goalId: goal.id, status })).resolves.toStrictEqual({
        kind: "saved",
      });
      await expect(readActiveGoalCount(user.id)).resolves.toBe(ACTIVE_GOALS_MAX);
      await expect(changeGoalStatus(user.id, goal.id, "active")).resolves.toStrictEqual({
        kind: "limited",
      });
      await expect(getGoal(user.id, goal.id)).resolves.toMatchObject({ status });
    },
  );
});
