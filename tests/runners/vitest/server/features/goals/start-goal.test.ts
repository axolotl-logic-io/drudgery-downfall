import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { listGoals } from "#tests/runners/vitest/server/shared/goal-list-test-kit.ts";
import {
  expectRedirect,
  redirectOf,
} from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { MOTIVATION } from "#tests/shared/create-goal-test-kit.ts";
import { fillGoals } from "#tests/shared/fill-goals-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readPassages,
  readTasksNow,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { startGoalAction } from "@/actions/features/goals/goal-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { ACTIVE_GOALS_MAX, GOAL_NAME_MAX } from "@/shared/constants/goals.ts";

const WHY_FIELD_LIMIT = 2000;

interface StartRequest {
  readonly submissionId: string;
  readonly name: string;
  readonly motivation: string;
}

function startRequest(
  name: string,
  others: Partial<Record<"motivation", string>> = {},
): StartRequest {
  return {
    submissionId: crypto.randomUUID(),
    name,
    motivation: MOTIVATION,
    ...others,
  };
}

async function signedInUser(): Promise<User> {
  const user = await testUser();
  await signIn(user);
  return user;
}

async function startedGoal(user: User, request: StartRequest): Promise<Goal> {
  const starting = startGoalAction(request);
  const [outcome] = await Promise.allSettled([starting]);
  const [goal] = await listGoals(user.id);
  if (goal === undefined) {
    throw new Error("No goal was created", { cause: outcome });
  }
  await expectRedirect(() => starting, `/goals/${goal.id}`);
  return goal;
}

describe("starting a goal", () => {
  test("opens its goal with empty collections", async () => {
    const user = await signedInUser();

    const started = await startedGoal(user, startRequest("Learn Spanish"));

    expect(started).toMatchObject({
      name: "Learn Spanish",
      status: "active",
    });
    await expect(readPassages(user.id, started.id)).resolves.toMatchObject([
      { type: "habit" },
      { type: "task" },
      { type: "tally" },
    ]);
  });

  test("starts with two daily habits, which earn nothing until they're done", async () => {
    const user = await signedInUser();

    const goal = await startedGoal(user, startRequest("Learn Spanish"));
    const { id } = goal;
    const { habits } = await startingPassages(user.id, id);
    const started = await readTasksNow(user.id, id, habits.id);

    expect(started).toMatchObject(
      (["makeProgress", "makeEasier"] as const).map((habit) => ({
        text: t(`newGoal.habits.${habit}`),
        recurring: true,
        cadence: "daily",
      })),
    );
    await expect(
      getDb().select({ event: events.event }).from(events).where(eq(events.userId, user.id)),
    ).resolves.toStrictEqual([]);

    const added = await testData(user).task(goal, "Read aloud", "daily");

    await expect(readTasksNow(user.id, id, habits.id)).resolves.toMatchObject([
      ...started.map((habit) => ({ id: habit.id })),
      { id: added.id },
    ]);
  });

  test("keeps the Why, trimmed, as its motivation", async () => {
    const user = await signedInUser();

    const started = await startedGoal(
      user,
      startRequest("Knit", { motivation: "  Make time for myself.  " }),
    );

    expect(started.motivation).toBe("Make time for myself.");
  });

  test("the Why can fill the 2000-character field", async () => {
    const user = await signedInUser();
    const motivation = "🦊".repeat(WHY_FIELD_LIMIT / 2);

    const started = await startedGoal(user, startRequest("Knit", { motivation }));

    expect(started.motivation).toBe(motivation);
  });

  test("each start is a goal of its own", async () => {
    const user = await signedInUser();

    const first = await startedGoal(user, startRequest("Learn Spanish"));
    const second = await startedGoal(user, startRequest("Learn Spanish"));

    expect(second.id).not.toBe(first.id);
    await expect(listGoals(user.id)).resolves.toHaveLength(2);
  });

  test("a concurrent duplicate submission creates one goal, which both open", async () => {
    const user = await signedInUser();
    const request = startRequest("Learn Spanish");

    const submissions = [startGoalAction(request), startGoalAction(request)];
    await Promise.allSettled(submissions);
    const saved = await listGoals(user.id);

    expect(saved).toHaveLength(1);

    const [goal] = saved;
    requireTestCondition(goal !== undefined, "No goal was created");

    await Promise.all(
      submissions.map((submission) => expectRedirect(() => submission, `/goals/${goal.id}`)),
    );

    const other = await signedInUser();
    const otherGoal = await startedGoal(other, request);

    expect(otherGoal.id).not.toBe(goal.id);
  });

  test("a sixth active goal is refused, and a repeat of the fifth isn't", async () => {
    const user = await signedInUser();
    await fillGoals(user, ACTIVE_GOALS_MAX - 1);
    const fifth = startRequest("Learn Spanish");
    await redirectOf(() => startGoalAction(fifth));

    await expect(startGoalAction(startRequest("Knit"))).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalStatus.limited", { max: ACTIVE_GOALS_MAX }),
    });

    await redirectOf(() => startGoalAction(fifth));

    await expect(listGoals(user.id)).resolves.toHaveLength(ACTIVE_GOALS_MAX);
  });

  test("two starts at once can't both take the last place", async () => {
    const user = await signedInUser();
    await fillGoals(user, ACTIVE_GOALS_MAX - 1);
    await Promise.allSettled([
      startGoalAction(startRequest("Learn Spanish")),
      startGoalAction(startRequest("Knit")),
    ]);

    await expect(listGoals(user.id)).resolves.toHaveLength(ACTIVE_GOALS_MAX);
  });

  test.for([
    {
      name: "a Why beyond the field limit",
      request: startRequest("Knit", {
        motivation: `${"🦊".repeat(WHY_FIELD_LIMIT / 2)}a`,
      }),
      answer: {
        field: "motivation",
        text: t("goalWhy.tooLong", { max: WHY_FIELD_LIMIT }),
      },
    },
    {
      name: "no Why",
      request: startRequest("Knit", { motivation: " \n " }),
      answer: { field: "motivation", text: t("goalWhy.missing") },
    },
    {
      name: "a name on two lines",
      request: startRequest("Fox\nden"),
      answer: {
        field: "name",
        text: t("goalName.nameProblem", {
          problem: "multiLine",
          max: GOAL_NAME_MAX,
        }),
      },
    },
    {
      name: "a submission ID that is not well formed",
      request: { ...startRequest("Knit"), submissionId: "goal-1" },
      answer: { text: t("newGoal.invalid") },
    },
  ])("with $name is refused and makes nothing", async ({ request, answer }) => {
    const user = await signedInUser();

    await expect(startGoalAction(request)).resolves.toStrictEqual({
      kind: "problem",
      ...answer,
    });
    await expect(listGoals(user.id)).resolves.toStrictEqual([]);
  });
});
