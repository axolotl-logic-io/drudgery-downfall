import type { Goal } from "@/domain/features/goals/goal.ts";
import type { GoalName } from "@/domain/features/goals/goal-name.ts";
import { GOAL_ID, type UserId } from "@/domain/shared/ids.ts";
import { getGoal } from "@/server/features/goals/goal-reads.ts";
import { fillNewGoal } from "@/server/features/goals/new-goal-parts.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { requireTestCondition } from "./condition-test-kit.ts";

const MOTIVATION = "Because it matters.";

/**
 * Makes a goal without the limit on active ones, so a test can go over it. It
 * starts with no habits.
 */
async function createGoal(
  owner: UserId,
  name: GoalName,
  { motivation = MOTIVATION }: { readonly motivation?: string } = {},
): Promise<Goal> {
  const goalId = GOAL_ID.parse(crypto.randomUUID());
  await saveChange(
    { name: "createGoal", user: owner, changed: { accounts: [owner] } },
    async (tx) => {
      await tx.insert(goals).values({ id: goalId, userId: owner, name, motivation });
      await fillNewGoal(tx, goalId, []);
      return { kind: "saved" as const };
    },
  );
  const goal = await getGoal(owner, goalId);
  requireTestCondition(goal !== undefined, "The goal can be read");
  return goal;
}

export { createGoal, MOTIVATION };
