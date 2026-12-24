// A task in one of its owner's two grimoires, for the tests that move it or its
// passage to the other.
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { testData } from "../../../../../shared/test-database/data-test-kit.ts";
import { startingPassages } from "../../../../../shared/test-database/page-reads-test-kit.ts";
import { testUser } from "../../../../../shared/test-database/user-test-kit.ts";

async function twoGrimoires(cadence?: Cadence): Promise<{
  readonly owner: User;
  readonly origin: Grimoire;
  readonly destination: Grimoire;
  readonly tasks: Passage;
  readonly incoming: Passage;
  readonly task: Task;
}> {
  const owner = await testUser();
  const data = testData(owner);
  const origin = await data.grimoire("Life admin");
  const destination = await data.grimoire("Learn Portuguese");
  const { tasks } = await startingPassages(owner.id, origin.id);
  const { tasks: incoming } = await startingPassages(owner.id, destination.id);
  const task = await data.task(origin, "Buy a Portuguese phrasebook", cadence);
  return { owner, origin, destination, tasks, incoming, task };
}

export { twoGrimoires };
