import { describe, expect, test } from "vitest";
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

describe("adding a recurring task", () => {
  test("adding a recurring task to a deleted goal is refused", async () => {
    const owner = await testUser();
    const habits = await newHabits(owner);
    await changeGoalStatus(owner.id, habits.goalId, "deleted");

    await expect(addMonthly(owner, habits, "Prune the roses")).resolves.toStrictEqual({
      kind: "inactive",
    });
  });
});
