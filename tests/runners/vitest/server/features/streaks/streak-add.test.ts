import { describe, expect, test } from "vitest";
import { readStreakTaskPassages } from "#tests/runners/vitest/server/shared/home-reads-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { onceA, testData, writeAndReadPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";

interface Destination {
  readonly goalId: GoalId;
  readonly id: PassageId;
}

async function newHabits(owner: User): Promise<Destination> {
  const goal = await testData(owner).goal("Garden");
  const { habits } = await startingPassages(owner.id, goal.id);
  return { id: habits.id, goalId: goal.id };
}

function addMonthly(
  actor: User,
  passage: Destination,
  text: string,
): ReturnType<typeof writeAndReadPassage> {
  return writeAndReadPassage(actor.id, passage.goalId, passage.id, {
    kind: "add",
    schedule: onceA("monthly"),
    text,
  });
}

describe("adding a recurring task from Home", () => {
  test("adding a recurring task to a deleted goal is refused", async () => {
    const owner = await testUser();
    const habits = await newHabits(owner);
    await changeGoalStatus(owner.id, habits.goalId, "deleted");

    await expect(addMonthly(owner, habits, "Prune the roses")).resolves.toStrictEqual({
      kind: "inactive",
    });
  });

  test("the default ignores other people's adds and falls back when the user's newest collection is unavailable", async () => {
    const owner = await testUser();
    const member = await testUser();
    const first = await newHabits(member);
    const latest = await newHabits(member);
    const shared = await newHabits(owner);
    await addMember(owner, shared.goalId, member);
    await addMonthly(member, shared, "Pot the herbs");
    await addMonthly(member, latest, "Prune the roses");
    await addMonthly(owner, shared, "Check the trellis");

    expect((await readStreakTaskPassages(member.id)).defaultId).toBe(latest.id);

    await changeGoalStatus(member.id, latest.goalId, "deleted");

    expect((await readStreakTaskPassages(member.id)).defaultId).toBe(first.id);
  });
});
