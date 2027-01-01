import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { writeOnceRemoved } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { failStatements } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { MOTIVATION } from "#tests/shared/create-goal-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { sharedGoal } from "#tests/shared/stored-members-test-kit.ts";
import { changeGoalAction } from "@/actions/features/goals/change-goal-action.ts";
import { GOAL_NAME } from "@/domain/features/goals/goal-name.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { changeGoalDetails, changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalStatusChanges } from "@/server/shared/db/tables/goal-status-changes.ts";
import { GOAL_NAME_MAX } from "@/shared/constants/goals.ts";

const UNAVAILABLE: ActionResult = {
  kind: "problem",
  text: t("goal.unavailable"),
};

async function savedStatuses(goalId: GoalId): Promise<string[]> {
  const rows = await getDb()
    .select({ status: goalStatusChanges.status })
    .from(goalStatusChanges)
    .where(eq(goalStatusChanges.goalId, goalId));
  return rows.map(({ status }) => status);
}

describe("changing a goal's name and why", () => {
  test("the owner saves a trimmed name", async () => {
    const { her, herData } = await twoUsers();
    const goal = await herData.goal();

    await expect(
      doesWriteExpireRead(
        () => getGoal(her.id, goal.id),
        async () => {
          await expect(
            changeGoalAction(
              formOf({ goalId: goal.id, name: "  Fox den  ", motivation: MOTIVATION }),
            ),
          ).resolves.toStrictEqual({ kind: "saved" });
        },
      ),
    ).resolves.toBe(true);
    expect((await getGoal(her.id, goal.id))?.name).toBe("Fox den");
  });

  test("a member saves a trimmed why, which everyone in the goal sees", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");
    await signIn(member);

    await expect(
      changeGoalAction(
        formOf({ goalId: goal.id, name: goal.name, motivation: "  Foxes need homes.  " }),
      ),
    ).resolves.toStrictEqual({ kind: "saved" });
    expect((await getGoal(owner.id, goal.id))?.motivation).toBe("Foxes need homes.");
  });

  test("refuses to remove the why", async () => {
    const { her, herData } = await twoUsers();
    const goal = await herData.goal();

    await expect(
      changeGoalAction(formOf({ goalId: goal.id, name: goal.name, motivation: "  " })),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalWhy.missing"),
      field: "motivation",
    });
    expect((await getGoal(her.id, goal.id))?.motivation).toBe(MOTIVATION);
  });

  test("refuses an invalid name", async () => {
    const { her, herData } = await twoUsers();
    const goal = await herData.goal();

    await expect(
      changeGoalAction(formOf({ goalId: goal.id, name: "Fox\nden", motivation: MOTIVATION })),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalName.nameProblem", { problem: "multiLine", max: GOAL_NAME_MAX }),
      field: "name",
    });
    expect((await getGoal(her.id, goal.id))?.name).toBe(goal.name);
  });

  test("a member removed while their rename waits changes nothing", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");

    await expect(
      writeOnceRemoved(member.id, goal.id, () =>
        changeGoalDetails(member.id, goal.id, {
          name: GOAL_NAME.parse("Owl roost"),
          motivation: MOTIVATION,
        }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
    expect((await getGoal(owner.id, goal.id))?.name).toBe("Fox den");
  });

  test("neither of two users can rename the other's goal", async () => {
    const { her, herData, other, otherData } = await twoUsers();
    const goal = await herData.goal();
    const foreign = await otherData.goal();
    await expect(
      changeGoalAction(formOf({ goalId: foreign.id, name: "Stolen", motivation: MOTIVATION })),
    ).resolves.toStrictEqual(UNAVAILABLE);
    await signIn(other);
    await expect(
      changeGoalAction(formOf({ goalId: goal.id, name: "Stolen too", motivation: MOTIVATION })),
    ).resolves.toStrictEqual(UNAVAILABLE);

    expect((await getGoal(her.id, goal.id))?.name).toBe(goal.name);
    expect((await getGoal(other.id, foreign.id))?.name).toBe(foreign.name);
  });
});

describe("changing a goal's status with its name and why", () => {
  test.for(["completed", "deleted"] as const)(
    "a member saves all of it as %s, for everyone in the goal",
    async (status) => {
      const { owner, member, goal } = await sharedGoal("Fox den");
      await signIn(member);

      await expect(
        doesWriteExpireRead(
          () => getGoal(owner.id, goal.id),
          async () => {
            await expect(
              changeGoalAction(
                formOf({ goalId: goal.id, name: "Owl roost", motivation: "Owls.", status }),
              ),
            ).resolves.toStrictEqual({ kind: "saved" });
          },
        ),
      ).resolves.toBe(true);
      await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({
        name: "Owl roost",
        motivation: "Owls.",
        status,
      });
      await expect(savedStatuses(goal.id)).resolves.toStrictEqual([status]);
    },
  );

  test("postpones only for the person who asks, and renames for everyone", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");
    await signIn(member);
    await changeGoalAction(
      formOf({
        goalId: goal.id,
        name: "Owl roost",
        motivation: MOTIVATION,
        status: "postponed",
      }),
    );

    await expect(getGoal(member.id, goal.id)).resolves.toMatchObject({
      name: "Owl roost",
      status: "postponed",
    });
    await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({
      name: "Owl roost",
      status: "active",
    });
  });

  test("saves nothing when the status can't be saved", async () => {
    const { her, herData } = await twoUsers();
    const goal = await herData.goal("Fox den");
    spyOnErrorLog();
    const failing = failStatements(/insert into "goal_status_changes"/iu);
    try {
      await expect(
        changeGoalAction(
          formOf({
            goalId: goal.id,
            name: "Owl roost",
            motivation: MOTIVATION,
            status: "deleted",
          }),
        ),
      ).resolves.toMatchObject({ kind: "problem" });
    } finally {
      failing.mockRestore();
    }

    await expect(getGoal(her.id, goal.id)).resolves.toMatchObject({
      name: "Fox den",
      status: "active",
    });
  });

  test("refuses to make a goal active, which has a limit", async () => {
    const { her, herData } = await twoUsers();
    const goal = await herData.goal("Fox den");
    await changeGoalStatus(her.id, goal.id, "completed");

    await expect(
      changeGoalAction(
        formOf({ goalId: goal.id, name: "Owl roost", motivation: MOTIVATION, status: "active" }),
      ),
    ).resolves.toMatchObject({ kind: "problem" });
    await expect(getGoal(her.id, goal.id)).resolves.toMatchObject({
      name: "Fox den",
      status: "completed",
    });
  });

  test("a member removed while their change waits changes nothing", async () => {
    const { owner, member, goal } = await sharedGoal("Fox den");

    await expect(
      writeOnceRemoved(member.id, goal.id, () =>
        changeGoalDetails(member.id, goal.id, {
          name: GOAL_NAME.parse("Owl roost"),
          motivation: MOTIVATION,
          status: "deleted",
        }),
      ),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
    await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({
      name: "Fox den",
      status: "active",
    });
  });
});
