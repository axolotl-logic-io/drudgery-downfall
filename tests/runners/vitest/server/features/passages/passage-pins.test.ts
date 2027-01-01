import { describe, expect, test } from "vitest";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { twoUsers } from "#tests/runners/vitest/server/shared/two-users-test-kit.ts";
import { t } from "#tests/shared/site-text.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData, testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { changePassagePinAction } from "@/actions/features/passages/passage-pin-actions.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import { pinPassage, placePinnedPassage } from "@/server/features/passages/passage-pin-writes.ts";
import { pinRows } from "@/shared/features/passages/passage-pin-layout.ts";
import { readPins } from "./passage-pins-test-kit.ts";

interface FourParts {
  readonly goal: Goal;
  readonly habits: PassageId;
  readonly tasks: PassageId;
  readonly tallies: PassageId;
  readonly essay: PassageId;
}

async function goalOfFour(owner: User): Promise<FourParts> {
  const goal = await testData(owner).goal("Essay on third places");
  const { habits, tasks, tallies } = await startingPassages(owner.id, goal.id);
  const { essayId: essay } = await testEssay(owner.id, goal.id, "Quotes");
  return { goal, habits: habits.id, tasks: tasks.id, tallies: tallies.id, essay };
}

async function pinnedIds(user: User, { id }: Goal): Promise<PassageId[]> {
  const pins = await readPins(user, id);
  return pins.map((pin) => pin.id);
}

describe("a goal's pins", () => {
  test("start with Habits and Tasks, and take others after them", async () => {
    const owner = await testUser();
    const { goal, habits, tasks, tallies, essay } = await goalOfFour(owner);

    await expect(pinnedIds(owner, goal)).resolves.toStrictEqual([habits, tasks]);

    await expect(pinPassage(owner.id, goal.id, essay, true)).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(pinnedIds(owner, goal)).resolves.toStrictEqual([habits, tasks, essay]);

    await expect(pinPassage(owner.id, goal.id, essay, true)).resolves.toStrictEqual({
      kind: "unchanged",
    });
    await expect(pinPassage(owner.id, goal.id, tasks, false)).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(pinPassage(owner.id, goal.id, tallies, false)).resolves.toStrictEqual({
      kind: "unchanged",
    });
    await expect(pinnedIds(owner, goal)).resolves.toStrictEqual([habits, essay]);

    await expect(pinPassage(owner.id, goal.id, tasks, true)).resolves.toStrictEqual({
      kind: "saved",
    });
    await expect(pinnedIds(owner, goal)).resolves.toStrictEqual([habits, essay, tasks]);
  });

  test("move before another, or last", async () => {
    const owner = await testUser();
    const { goal, habits, tasks, tallies, essay } = await goalOfFour(owner);
    await pinPassage(owner.id, goal.id, essay, true);
    await pinPassage(owner.id, goal.id, tallies, true);

    await expect(
      placePinnedPassage(owner.id, goal.id, { passageId: tallies, target: tasks }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(pinnedIds(owner, goal)).resolves.toStrictEqual([habits, tallies, tasks, essay]);

    await expect(
      placePinnedPassage(owner.id, goal.id, { passageId: habits, target: undefined }),
    ).resolves.toStrictEqual({ kind: "saved" });
    await expect(pinnedIds(owner, goal)).resolves.toStrictEqual([tallies, tasks, essay, habits]);
  });

  test("share row changes even when their order stays the same", async () => {
    const owner = await testUser();
    const member = await testUser();
    const { goal, habits, tasks, essay } = await goalOfFour(owner);
    await addMember(owner, goal.id, member);
    await pinPassage(owner.id, goal.id, essay, true);

    await expect(
      doesWriteExpireRead(
        () => readPins(owner, goal.id),
        () =>
          placePinnedPassage(member.id, goal.id, {
            passageId: essay,
            target: tasks,
            edge: "right",
          }),
      ),
    ).resolves.toBe(true);
    expect(pinRows(await readPins(owner, goal.id))).toStrictEqual([[habits], [tasks, essay]]);

    await pinPassage(member.id, goal.id, tasks, false);

    expect(pinRows(await readPins(owner, goal.id))).toStrictEqual([[habits], [essay]]);
  });

  test("don't move if they aren't pinned, or before one that isn't", async () => {
    const owner = await testUser();
    const { goal, habits, tasks, tallies, essay } = await goalOfFour(owner);

    await expect(
      placePinnedPassage(owner.id, goal.id, { passageId: essay, target: tasks }),
    ).resolves.toStrictEqual({ kind: "missing" });
    await expect(
      placePinnedPassage(owner.id, goal.id, { passageId: tasks, target: tallies }),
    ).resolves.toStrictEqual({ kind: "missing" });
    await expect(pinnedIds(owner, goal)).resolves.toStrictEqual([habits, tasks]);
  });

  test("belong to the goal, so a member's change expires what its owner reads", async () => {
    const owner = await testUser();
    const member = await testUser();
    const { goal, habits, tasks, essay } = await goalOfFour(owner);
    await addMember(owner, goal.id, member);

    await expect(
      doesWriteExpireRead(
        () => readPins(owner, goal.id),
        () => pinPassage(member.id, goal.id, essay, true),
      ),
    ).resolves.toBe(true);
    await expect(pinnedIds(owner, goal)).resolves.toStrictEqual([habits, tasks, essay]);
    await expect(
      doesWriteExpireRead(
        () => readPins(member, goal.id),
        () => placePinnedPassage(owner.id, goal.id, { passageId: essay, target: habits }),
      ),
    ).resolves.toBe(true);
    await expect(pinnedIds(member, goal)).resolves.toStrictEqual([essay, habits, tasks]);
  });

  test("another user can neither read nor change a goal's pins", async () => {
    const { her, other, otherData } = await twoUsers();
    const foreign = await otherData.goal();
    const { habits, tasks, tallies } = await startingPassages(other.id, foreign.id);

    await expect(readPins(her, foreign.id)).resolves.toStrictEqual([]);
    await expect(
      changePassagePinAction({
        goalId: foreign.id,
        change: { kind: "pin", id: tallies.id, pinned: true },
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.unavailable"),
    });
    await expect(
      changePassagePinAction({
        goalId: foreign.id,
        change: { kind: "move", id: tasks.id },
      }),
    ).resolves.toStrictEqual({
      kind: "problem",
      text: t("passages.unavailable"),
    });
    await expect(readPins(other, foreign.id)).resolves.toStrictEqual([
      { id: habits.id, row: null },
      { id: tasks.id, row: null },
    ]);
  });
});
