import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";

async function twoGoals(cadence?: Cadence): Promise<{
  readonly owner: User;
  readonly origin: Goal;
  readonly destination: Goal;
  /** The collection that the task is in: Habits if it has a cadence. */
  readonly tasks: Passage;
  /** The same collection of the destination. */
  readonly incoming: Passage;
  readonly task: Task;
}> {
  const owner = await testUser();
  const data = testData(owner);
  const origin = await data.goal("Life admin");
  const destination = await data.goal("Learn Portuguese");
  const kind = cadence === undefined ? "tasks" : "habits";
  const { [kind]: tasks } = await startingPassages(owner.id, origin.id);
  const { [kind]: incoming } = await startingPassages(owner.id, destination.id);
  const task = await data.task(origin, "Buy a Portuguese phrasebook", cadence);
  return { owner, origin, destination, tasks, incoming, task };
}

export { twoGoals };
