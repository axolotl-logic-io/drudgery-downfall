import { describe, expect, test } from "vitest";
import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { onceA, testData, writeAndReadPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { readTasksNow, startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changeTaskAction } from "@/actions/features/passages/task-actions.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { TASK_LINE_MAX } from "@/shared/constants/passages.ts";
import { taskChanges } from "./task-changes-test-kit.ts";

describe("the changes sent from a passage", () => {
  test("reorder, edit, move and remove a task", async () => {
    const owner = await testUser();
    const data = testData(owner);
    await signIn(owner);
    const goal = await data.goal("Workshop");
    const { id: goalId } = goal;
    const { tasks: source, habits: destination } = await startingPassages(owner.id, goalId);

    const second = await data.task(goal, "Second");
    const first = await data.task(goal, "First");

    const placement = {
      goalId,
      passageId: source.id,
      change: { kind: "place", id: first.id, before: second.id },
    };

    await expect(changeTaskAction(sentRequest(placement))).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(changeTaskAction(sentRequest(placement))).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(
      changeTaskAction({
        goalId,
        passageId: source.id,
        change: { kind: "edit", id: first.id, text: "First draft" },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    expect((await readTasksNow(owner.id, goalId, source.id)).map(({ text }) => text)).toStrictEqual(
      ["First draft", "Second"],
    );

    await expect(
      changeTaskAction({
        goalId,
        passageId: source.id,
        change: { kind: "move", id: first.id, destination: destination.id },
      }),
    ).resolves.toMatchObject({ kind: "saved" });
    await expect(readTasksNow(owner.id, goalId, destination.id)).resolves.toMatchObject([
      {
        id: first.id,
        taskNumber: first.taskNumber,
        text: "First draft",
      },
    ]);

    const removal = {
      goalId,
      passageId: source.id,
      change: { kind: "remove", id: second.id },
    };

    await expect(changeTaskAction(sentRequest(removal))).resolves.toMatchObject({
      kind: "saved",
    });
    await expect(readTasksNow(owner.id, goalId, source.id)).resolves.toStrictEqual([]);
  });

  test("offer an Undo, which works once and offers nothing", async () => {
    const { owner, goal, passageId } = await taskChanges();
    await signIn(owner);

    const added = await changeTaskAction({
      goalId: goal.id,
      passageId,
      change: { kind: "add", text: "Buy flour" },
    });
    requireTestCondition(
      added.kind === "saved" && added.historyRequest !== undefined,
      "The add offered no Undo",
    );

    await expect(changeTaskAction(added.historyRequest)).resolves.toStrictEqual({ kind: "saved" });
    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toStrictEqual([]);
    await expect(changeTaskAction(added.historyRequest)).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.changeProblems.unchanged"),
    });
  });

  test("name the task that already has the text of a new one", async () => {
    const { owner, goal, passageId } = await taskChanges();
    await signIn(owner);
    const { id: flour } = await testData(owner).task(goal, "Buy flour");
    const target = { goalId: goal.id, passageId };
    const add = {
      ...target,
      change: { kind: "add", text: "buy flour" },
    };

    await expect(changeTaskAction(sentRequest(add))).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalOverview.adder.already", {
        text: "Buy flour",
        checkedOff: "false",
      }),
    });

    await changeTaskAction({
      ...target,
      change: { kind: "check", id: flour, checkedOff: true },
    });

    await expect(changeTaskAction(sentRequest(add))).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalOverview.adder.already", {
        text: "Buy flour",
        checkedOff: "true",
      }),
    });
  });

  test("name the task that keeps a moved one out of the other collection", async () => {
    const { owner, goal, passageId } = await taskChanges();
    await signIn(owner);
    const { habits } = await startingPassages(owner.id, goal.id);
    const { id } = await testData(owner).task(goal, "Buy flour");
    await changeTaskAction({
      goalId: goal.id,
      passageId: habits.id,
      change: { kind: "add", text: "buy flour" },
    });

    await expect(
      changeTaskAction({
        goalId: goal.id,
        passageId,
        change: { kind: "move", id, destination: habits.id },
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.alreadyThere", {
        text: "buy flour",
        checkedOff: "false",
      }),
    });
  });

  test("can't change a habit in a deleted goal", async () => {
    const { owner, goal } = await taskChanges();
    await signIn(owner);
    const { habits } = await startingPassages(owner.id, goal.id);
    const { id } = await testData(owner).task(goal, "Bake bread", "weekly");
    await changeGoalStatus(owner.id, goal.id, "deleted");

    await expect(
      changeTaskAction({
        goalId: goal.id,
        passageId: habits.id,
        change: { kind: "edit", id, text: "Bake bread", schedule: onceA("daily") },
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.changeProblems.inactive"),
    });
  });

  test("can't make a tally repeat", async () => {
    const { owner, goal } = await taskChanges();
    await signIn(owner);
    const { tallies: counts } = await startingPassages(owner.id, goal.id);
    const { passage } = await writeAndReadPassage(owner.id, goal.id, counts.id, {
      kind: "add",
      text: "Pages read",
    });
    const [tally] = passage?.tasks ?? [];
    requireTestCondition(tally !== undefined, "Missing tally");
    const target = { goalId: goal.id, passageId: counts.id };
    const refused = {
      kind: "problem",
      text: t("passages.changeProblems.invalid"),
    };

    await expect(
      changeTaskAction({
        ...target,
        change: { kind: "add", text: "Laps swum", schedule: onceA("daily") },
      }),
    ).resolves.toStrictEqual(refused);
    await expect(
      changeTaskAction({
        ...target,
        change: {
          kind: "edit",
          id: tally.id,
          text: "Pages read",
          schedule: onceA("daily"),
        },
      }),
    ).resolves.toStrictEqual(refused);
  });

  test("trim a task's text, and refuse one that is empty, long or on two lines", async () => {
    const { owner, goal, passageId } = await taskChanges();
    await signIn(owner);
    const { id } = await testData(owner).task(goal, "Buy flour");
    const target = { goalId: goal.id, passageId };

    await expect(
      Promise.all(
        [
          { kind: "add", text: " " },
          { kind: "edit", id, text: "a".repeat(TASK_LINE_MAX + 1) },
          { kind: "split", id, texts: ["Buy flour", "Buy\nyeast"] },
          { kind: "split", id, texts: ["Buy flour"] },
        ].map((change) => changeTaskAction(sentRequest({ ...target, change }))),
      ),
    ).resolves.toStrictEqual(
      [
        t("passages.invalidText", { max: TASK_LINE_MAX }),
        t("passages.invalidText", { max: TASK_LINE_MAX }),
        t("passages.invalidText", { max: TASK_LINE_MAX }),
        t("passages.changeProblems.invalid"),
      ].map((text) => ({ kind: "problem", text })),
    );

    await changeTaskAction({
      ...target,
      change: { kind: "edit", id, text: " Buy yeast " },
    });

    await expect(readTasksNow(owner.id, goal.id, passageId)).resolves.toMatchObject([
      { text: "Buy yeast" },
    ]);
  });

  test("refuse a change of an unknown kind", async () => {
    const { owner, goal, passageId } = await taskChanges();
    await signIn(owner);

    await expect(
      changeTaskAction(
        sentRequest({
          goalId: goal.id,
          passageId,
          change: { kind: "juggle" },
        }),
      ),
    ).resolves.toMatchObject({
      kind: "problem",
      text: t("passages.changeProblems.invalid"),
    });
  });
});
