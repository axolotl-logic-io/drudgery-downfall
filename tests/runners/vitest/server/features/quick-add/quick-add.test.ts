import { describe, expect, test } from "vitest";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { savedWithHistory } from "#tests/runners/vitest/shared/saved-passage-change-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow, startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import {
  listQuickAddGoalsAction,
  saveQuickAddAction,
} from "@/actions/features/quick-add/quick-add-actions.ts";
import type { QuickAddGoals } from "@/domain/features/quick-add/quick-add.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { ownerWithGoal } from "./quick-add-test-kit.ts";

async function offeredGoals(): Promise<QuickAddGoals["goals"]> {
  const answer = await listQuickAddGoalsAction();
  requireTestCondition(answer.kind === "saved", "Nothing was offered");
  return answer.goals;
}

describe("what Quick Add offers and saves", () => {
  test("a goal's collections and labels are offered, and text on two lines is refused", async () => {
    const { owner, goal, passageId } = await ownerWithGoal("Pottery");
    await writePassageContents(owner.id, goal.id, passageId, {
      kind: "add",
      text: "Buy glaze",
      label: "Studio",
    });
    const [offered] = await offeredGoals();

    expect(offered).toMatchObject({
      id: goal.id,
      passages: [{ type: "habit" }, { type: "task" }, { type: "tally" }],
      labels: [{ name: "Studio" }],
    });

    await expect(
      saveQuickAddAction({ goalId: goal.id, passageId, text: "Clay\nGlaze" }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("quickAdd.problem", { problem: "multiLine", max: TASK_LINE_MAX }),
    });
    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toHaveLength(1);
  });

  test("an item can get a label, which is made once whatever its capitals", async () => {
    const { owner, goal, passageId } = await ownerWithGoal("Pottery");
    const { habits } = await startingPassages(owner.id, goal.id);
    const request = { goalId: goal.id, passageId, text: "Mix the slip", checkedOff: true };

    await expect(saveQuickAddAction({ ...request, label: " Studio " })).resolves.toStrictEqual(
      savedWithHistory(goal.id, passageId, 2),
    );
    await expect(
      saveQuickAddAction({
        goalId: goal.id,
        passageId: habits.id,
        text: "Sweep the studio",
        label: "studio",
      }),
    ).resolves.toStrictEqual(savedWithHistory(goal.id, habits.id, 1));

    const [task] = await readTasksNow(owner.id, goal.id, passageId);

    expect(task).toMatchObject({
      text: "Mix the slip",
      taskNumber: 1,
      checkedOff: true,
      label: { name: "Studio" },
    });
    await expect(readTasksNow(owner.id, goal.id, habits.id)).resolves.toMatchObject([
      { text: "Sweep the studio", recurring: true, cadence: "daily", label: task?.label },
    ]);
  });

  test("deleted goals stay out of Quick Add", async () => {
    const { owner, goal: active } = await ownerWithGoal("Pottery");
    const deleted = await testData(owner).goal("Old mugs");
    await changeGoalStatus(owner.id, deleted.id, "deleted");

    expect((await offeredGoals()).map(({ id }) => id)).toStrictEqual([active.id]);

    const { tasks: passage } = await startingPassages(owner.id, deleted.id);

    await expect(
      saveQuickAddAction({
        goalId: deleted.id,
        passageId: passage.id,
        text: "Too late",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.changeProblems.inactive"),
    });
    await expect(readTasksNow(owner.id, deleted.id, passage.id)).resolves.toStrictEqual([]);
  });

  test("empty or over-long text is refused with its reason", async () => {
    const { owner, goal } = await ownerWithGoal("Pottery");
    const { tallies: counts } = await startingPassages(owner.id, goal.id);
    const passageId = counts.id;
    const target = { goalId: goal.id, passageId };

    await expect(saveQuickAddAction({ ...target, text: " \n\t " })).resolves.toStrictEqual({
      kind: "problem",
      text: t("quickAdd.problem", { problem: "missing", max: TASK_LINE_MAX }),
    });
    await expect(
      saveQuickAddAction({
        ...target,
        text: "a".repeat(TASK_LINE_MAX + 1),
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("quickAdd.problem", { problem: "tooLong", max: TASK_LINE_MAX }),
    });
    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toStrictEqual([]);

    const longest = "a".repeat(TASK_LINE_MAX);

    await expect(saveQuickAddAction({ ...target, text: `  ${longest}  ` })).resolves.toStrictEqual(
      savedWithHistory(goal.id, passageId, 1),
    );
    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toMatchObject([
      { text: longest },
    ]);
  });

  test("a text that the collection has is refused, naming its task", async () => {
    const { owner, goal, passageId } = await ownerWithGoal("Pottery");
    await testData(owner).task(goal, "Buy glaze");

    await expect(
      saveQuickAddAction({
        goalId: goal.id,
        passageId,
        text: "buy glaze",
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalOverview.adder.already", {
        text: "Buy glaze",
        checkedOff: "false",
      }),
    });
  });

  test("a member is offered the shared goal and saves to it", async () => {
    const [{ owner, goal, passageId }, member] = await Promise.all([
      ownerWithGoal("Shared studio"),
      testUser(),
    ]);
    await addMember(owner, goal.id, member);
    await signIn(member);

    await expect(offeredGoals()).resolves.toMatchObject([
      { id: goal.id, sharing: { kind: "joined" } },
    ]);
    await expect(
      saveQuickAddAction({
        goalId: goal.id,
        passageId,
        text: "Buy glaze",
      }),
    ).resolves.toStrictEqual(savedWithHistory(goal.id, passageId, 1));
    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toMatchObject([
      { text: "Buy glaze", taskNumber: 1, checkedOff: false },
    ]);
  });
});
