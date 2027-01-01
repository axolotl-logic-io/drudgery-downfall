import { describe, expect, test } from "vitest";
import { readGoalPins } from "#tests/runners/vitest/server/shared/goal-list-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { sentRequest } from "#tests/shared/sent-request.ts";
import { t } from "#tests/shared/site-text.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import {
  changeGoalPinAction,
  setGoalPinPassagesAction,
} from "@/actions/features/goals/goal-pin-actions.ts";
import { moveEssay } from "@/server/features/essays/essay-settings-writes.ts";
import { pinGoal, placeGoalPin } from "@/server/features/goals/goal-pin-writes.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { removeFromGoal } from "@/server/features/goals/membership-writes.ts";
import { pinRows } from "@/shared/features/passages/passage-pin-layout.ts";

describe("personal goal pins", () => {
  test("appends pins and unpins without changing another member's pins", async () => {
    const { her, herData, other } = await twoUsers();
    const first = await herData.goal("Garden");
    const second = await herData.goal("Kitchen");
    await addMember(her, first.id, other);
    await pinGoal(other.id, first.id, true);
    function read(): ReturnType<typeof readGoalPins> {
      return readGoalPins(her.id);
    }

    await expect(
      doesWriteExpireRead(read, () =>
        changeGoalPinAction({ kind: "pin", id: first.id, pinned: true }),
      ),
    ).resolves.toBe(true);
    await expect(
      changeGoalPinAction({ kind: "pin", id: second.id, pinned: true }),
    ).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(pinGoal(her.id, first.id, true)).resolves.toStrictEqual({ kind: "unchanged" });
    expect((await read()).map(({ id }) => id)).toStrictEqual([first.id, second.id]);
    await expect(
      doesWriteExpireRead(read, () =>
        changeGoalPinAction({ kind: "pin", id: first.id, pinned: false }),
      ),
    ).resolves.toBe(true);
    expect((await read()).map(({ id }) => id)).toStrictEqual([second.id]);
    expect((await readGoalPins(other.id)).map(({ id }) => id)).toStrictEqual([first.id]);
  });

  test("a member's pin leaves the owner's reads of the goal kept", async () => {
    const { her, herData, other } = await twoUsers();
    const goal = await herData.goal("Garden");
    await addMember(her, goal.id, other);

    await expect(
      doesWriteExpireRead(
        () => getGoal(her.id, goal.id),
        () => pinGoal(other.id, goal.id, true),
      ),
    ).resolves.toBe(false);
  });

  test("places pins at edges and can move a pin to the end", async () => {
    const { her, herData } = await twoUsers();
    const first = await herData.goal("Garden");
    const second = await herData.goal("Kitchen");
    const third = await herData.goal("Observatory");
    await pinGoal(her.id, first.id, true);
    await pinGoal(her.id, second.id, true);
    await pinGoal(her.id, third.id, true);
    function read(): ReturnType<typeof readGoalPins> {
      return readGoalPins(her.id);
    }

    await expect(
      doesWriteExpireRead(read, () =>
        changeGoalPinAction({
          kind: "move",
          id: third.id,
          target: second.id,
          edge: "right",
        }),
      ),
    ).resolves.toBe(true);
    expect(pinRows(await read())).toStrictEqual([[first.id], [second.id, third.id]]);
    await expect(placeGoalPin(her.id, { goalId: first.id })).resolves.toStrictEqual({
      kind: "saved",
    });
    expect(pinRows(await read())).toStrictEqual([[second.id], [third.id, first.id]]);
  });

  test("saves a passage selection and skips passages that move away", async () => {
    const { her, herData } = await twoUsers();
    const source = await herData.goal("Garden");
    const destination = await herData.goal("Kitchen");
    const { tasks } = await startingPassages(her.id, source.id);
    const essay = await testEssay(her.id, source.id, "Garden notes");
    const foreign = await startingPassages(her.id, destination.id);
    await pinGoal(her.id, source.id, true);
    function read(): ReturnType<typeof readGoalPins> {
      return readGoalPins(her.id);
    }

    await expect(
      doesWriteExpireRead(read, () =>
        setGoalPinPassagesAction({ goalId: source.id, passageIds: [essay.essayId, tasks.id] }),
      ),
    ).resolves.toBe(true);
    await expect(
      setGoalPinPassagesAction({ goalId: source.id, passageIds: [foreign.tasks.id] }),
    ).resolves.toStrictEqual({ kind: "problem", text: t("goalsPage.failed") });
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownPassageIds: [essay.essayId, tasks.id] },
    ]);
    await expect(
      doesWriteExpireRead(read, () => moveEssay(her.id, essay, destination.id)),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownPassageIds: [tasks.id] },
    ]);
    await expect(
      setGoalPinPassagesAction({ goalId: source.id, passageIds: [] }),
    ).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(read()).resolves.toStrictEqual([
      { id: source.id, row: null, shownPassageIds: [] },
    ]);
  });

  test("hides Deleted and closed goals and keeps their pins for restored access", async () => {
    const { her, other, otherData } = await twoUsers();
    const goal = await otherData.goal();
    await addMember(other, goal.id, her);
    await pinGoal(her.id, goal.id, true);
    function read(): ReturnType<typeof readGoalPins> {
      return readGoalPins(her.id);
    }

    await expect(
      doesWriteExpireRead(read, () => changeGoalStatus(other.id, goal.id, "deleted")),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([]);
    await expect(
      changeGoalPinAction({ kind: "pin", id: goal.id, pinned: false }),
    ).resolves.toStrictEqual({ kind: "problem", text: t("goalsPage.failed") });
    await expect(
      doesWriteExpireRead(read, () => changeGoalStatus(other.id, goal.id, "active")),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([
      { id: goal.id, row: null, shownPassageIds: null },
    ]);

    await expect(
      doesWriteExpireRead(read, () =>
        removeFromGoal(other.id, {
          goalId: goal.id,
          person: her.id,
        }),
      ),
    ).resolves.toBe(true);
    await expect(read()).resolves.toStrictEqual([]);
    await expect(
      changeGoalPinAction({ kind: "pin", id: goal.id, pinned: true }),
    ).resolves.toStrictEqual({ kind: "problem", text: t("goalsPage.failed") });
    await expect(changeGoalPinAction({ kind: "move", id: goal.id })).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalsPage.failed"),
    });
    await expect(
      setGoalPinPassagesAction({ goalId: goal.id, passageIds: [] }),
    ).resolves.toStrictEqual({ kind: "problem", text: t("goalsPage.failed") });

    await addMember(other, goal.id, her);

    await expect(read()).resolves.toStrictEqual([
      { id: goal.id, row: null, shownPassageIds: null },
    ]);
  });

  test("refuses more than 200 passage choices without altering the saved pin", async () => {
    const { her, herData } = await twoUsers();
    const goal = await herData.goal("Garden");
    const { habits, tasks } = await startingPassages(her.id, goal.id);
    await pinGoal(her.id, goal.id, true);

    await expect(
      setGoalPinPassagesAction({
        goalId: goal.id,
        passageIds: Array.from({ length: 200 }, () => tasks.id),
      }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(
      setGoalPinPassagesAction({
        goalId: goal.id,
        passageIds: Array.from({ length: 201 }, () => habits.id),
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("goalsPage.failed"),
    });
    await expect(readGoalPins(her.id)).resolves.toStrictEqual([
      { id: goal.id, row: null, shownPassageIds: [tasks.id] },
    ]);
  });

  test("pinning a goal that is gone refreshes the user's pins", async () => {
    const { her, herData } = await twoUsers();
    await herData.goal();

    await expect(
      doesWriteExpireRead(
        () => readGoalPins(her.id),
        () =>
          changeGoalPinAction(
            sentRequest({
              kind: "pin",
              id: crypto.randomUUID(),
              pinned: true,
            }),
          ),
      ),
    ).resolves.toBe(true);
  });

  test("pinning a goal that is already pinned refreshes the user's pins", async () => {
    const { her, herData } = await twoUsers();
    const goal = await herData.goal();
    const pin = { kind: "pin", id: goal.id, pinned: true };
    await expect(changeGoalPinAction(sentRequest(pin))).resolves.toStrictEqual({
      kind: "saved",
    });

    await expect(
      doesWriteExpireRead(
        () => readGoalPins(her.id),
        () => changeGoalPinAction(sentRequest(pin)),
      ),
    ).resolves.toBe(true);
  });
});
