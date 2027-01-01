import { asc, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { writeOnceRemoved } from "#tests/runners/vitest/server/shared/lock-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { fillGoals } from "#tests/shared/fill-goals-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import {
  addInvitee,
  addMember,
  addRemovedMember,
  ownerWithTwoGoals,
  sharedGoal,
} from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeGoalStatusAction } from "@/actions/features/goals/goal-actions.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalStatusChanges } from "@/server/shared/db/tables/goal-status-changes.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { ACTIVE_GOALS_MAX } from "@/shared/constants/goals.ts";

const UNAVAILABLE: ActionResult = {
  kind: "problem",
  text: t("goal.unavailable"),
};

describe("goal status changes", () => {
  describe("deleting a goal", () => {
    test("a member can delete a goal and the owner's reads update", async () => {
      const { owner, member, goal } = await sharedGoal();
      const deletion = { goalId: goal.id, status: "deleted" };
      await signIn(member);

      await expect(
        doesWriteExpireRead(
          () => getGoal(owner.id, goal.id),
          async (): Promise<void> => {
            await expect(changeGoalStatusAction(sentRequest(deletion))).resolves.toStrictEqual({
              kind: "saved",
            });
          },
        ),
      ).resolves.toBe(true);
      await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({
        status: "deleted",
      });
      await expect(getGoal(member.id, goal.id)).resolves.toMatchObject({
        status: "deleted",
      });
      await expect(changeGoalStatusAction(sentRequest(deletion))).resolves.toStrictEqual({
        kind: "saved",
      });
    });
  });

  describe("restoring a goal", () => {
    test("restoring makes the same goal active again", async () => {
      const owner = await testUser();
      const goal = await testData(owner).goal();
      await changeGoalStatus(owner.id, goal.id, "deleted");
      await signIn(owner);

      await expect(
        changeGoalStatusAction({
          goalId: goal.id,
          status: "active",
        }),
      ).resolves.toStrictEqual({ kind: "saved" });
      await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({
        id: goal.id,
        status: "active",
      });
    });
  });

  describe("postponing a goal", () => {
    test("changes it only for the person who asks, until they resume it", async () => {
      const { owner, member, goal } = await sharedGoal();
      await signIn(member);

      await expect(
        changeGoalStatusAction({ goalId: goal.id, status: "postponed" }),
      ).resolves.toStrictEqual({ kind: "saved" });
      await expect(getGoal(member.id, goal.id)).resolves.toMatchObject({ status: "postponed" });
      await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({ status: "active" });

      await changeGoalStatusAction({ goalId: goal.id, status: "active" });

      await expect(getGoal(member.id, goal.id)).resolves.toMatchObject({ status: "active" });
    });

    test("a completed goal is completed for everyone, also for who postponed it", async () => {
      const { owner, member, goal } = await sharedGoal();
      await changeGoalStatus(member.id, goal.id, "postponed");
      await changeGoalStatus(owner.id, goal.id, "completed");

      await expect(getGoal(member.id, goal.id)).resolves.toMatchObject({ status: "completed" });
    });
  });

  describe("the limit on active goals", () => {
    test("keeps a sixth goal from becoming active, and allows it once there is room", async () => {
      const owner = await testUser();
      const [first, , , , , sixth] = await fillGoals(owner, ACTIVE_GOALS_MAX + 1);
      requireTestCondition(first !== undefined && sixth !== undefined, "Six goals were made");
      await changeGoalStatus(owner.id, sixth.id, "completed");

      await expect(changeGoalStatus(owner.id, sixth.id, "active")).resolves.toStrictEqual({
        kind: "limited",
      });

      await changeGoalStatus(owner.id, first.id, "postponed");

      await expect(changeGoalStatus(owner.id, sixth.id, "active")).resolves.toStrictEqual({
        kind: "saved",
      });
    });

    test("a goal that someone else restores arrives postponed for a full member", async () => {
      const { owner, member, goal } = await sharedGoal();
      await changeGoalStatus(owner.id, goal.id, "deleted");
      await fillGoals(member);
      await changeGoalStatus(owner.id, goal.id, "active");

      await expect(getGoal(member.id, goal.id)).resolves.toMatchObject({ status: "postponed" });
      await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({ status: "active" });
    });

    test("going on with a goal leaves other members' goals as they are", async () => {
      const { owner, member, goal } = await sharedGoal();
      await fillGoals(member);
      await changeGoalStatus(owner.id, goal.id, "postponed");
      await changeGoalStatus(owner.id, goal.id, "active");

      await expect(getGoal(member.id, goal.id)).resolves.toMatchObject({ status: "active" });
    });
  });

  test.for([
    ["pending invitee", addInvitee],
    ["removed member", addRemovedMember],
    ["stranger", (): Promise<void> => Promise.resolve()],
  ] as const)("a %s cannot delete or restore another user's goal", async ([, join]) => {
    const [owner, outsider] = await Promise.all([testUser(), testUser()]);
    const goal = await testData(owner).goal();
    await join(owner, goal.id, outsider);
    await signIn(outsider);

    await expect(
      changeGoalStatusAction({
        goalId: goal.id,
        status: "deleted",
      }),
    ).resolves.toStrictEqual(UNAVAILABLE);
    await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({
      status: "active",
    });

    await changeGoalStatus(owner.id, goal.id, "deleted");

    await expect(
      changeGoalStatusAction({
        goalId: goal.id,
        status: "active",
      }),
    ).resolves.toStrictEqual(UNAVAILABLE);
    await expect(getGoal(owner.id, goal.id)).resolves.toMatchObject({
      status: "deleted",
    });
  });

  test("a goal that is no longer open refreshes the user's reads", async () => {
    const [owner, outsider] = await Promise.all([testUser(), testUser()]);
    const goal = await testData(owner).goal();
    const own = await testData(outsider).goal();

    await expect(
      doesWriteExpireRead(
        () => getGoal(outsider.id, own.id),
        () => changeGoalStatus(outsider.id, goal.id, "deleted"),
      ),
    ).resolves.toBe(true);
  });

  test("each new status is saved with its time, and a repeated one isn't", async () => {
    const owner = await testUser();
    const goal = await testData(owner).goal();
    for (const status of ["active", "deleted", "deleted", "active"] as const) {
      await changeGoalStatus(owner.id, goal.id, status);
    }

    const changes = await getDb()
      .select({
        status: goalStatusChanges.status,
        changedAt: goalStatusChanges.changedAt,
      })
      .from(goalStatusChanges)
      .where(eq(goalStatusChanges.goalId, goal.id))
      .orderBy(asc(goalStatusChanges.changedAt));

    expect(changes.map(({ status }) => status)).toStrictEqual(["deleted", "active"]);
    expect(changes.every(({ changedAt }) => changedAt >= goal.createdAt)).toBe(true);
  });

  test("a malformed request is answered", async () => {
    await signIn(await testUser());

    await expect(
      changeGoalStatusAction(sentRequest({ goalId: "fox", status: "deleted" })),
    ).resolves.toStrictEqual(UNAVAILABLE);
  });

  test("a deletion sends the same statements however much the goal holds", async () => {
    const { owner, first, second } = await ownerWithTwoGoals();
    await addMember(owner, second.id, await testUser());
    await addInvitee(owner, second.id, await testUser());
    await testData(owner).task(second, "Sweep");
    await testData(owner).task(second, "Water the ferns");
    const whenEmpty = await statementsOf(() => changeGoalStatus(owner.id, first.id, "deleted"));

    await expect(
      statementsOf(() => changeGoalStatus(owner.id, second.id, "deleted")),
    ).resolves.toStrictEqual(whenEmpty);
  });

  test("a member removed while their change waits changes nothing", async () => {
    const { member, goal } = await sharedGoal();

    await expect(
      writeOnceRemoved(member.id, goal.id, () => changeGoalStatus(member.id, goal.id, "deleted")),
    ).resolves.toStrictEqual([{ status: "fulfilled", value: { kind: "missing" } }]);
    await expect(
      getDb().select({ status: goals.status }).from(goals).where(eq(goals.id, goal.id)),
    ).resolves.toStrictEqual([{ status: "active" }]);
  });
});
