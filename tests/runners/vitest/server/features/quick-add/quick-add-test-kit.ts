import { signIn } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";

async function ownerWithGoal(name: string): Promise<{
  readonly owner: User;
  readonly goal: Goal;
  readonly passageId: PassageId;
}> {
  const owner = await testUser();
  const goal = await testData(owner).goal(name);
  const { tasks } = await startingPassages(owner.id, goal.id);
  await signIn(owner);
  return { owner, goal, passageId: tasks.id };
}

export { ownerWithGoal };
