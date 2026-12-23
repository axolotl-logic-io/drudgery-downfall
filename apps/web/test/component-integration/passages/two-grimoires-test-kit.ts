// A task in one of its owner's two quests, for the tests that move it or its
// passage to the other.
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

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
  const origin = await data.quest("Life admin");
  const destination = await data.quest("Learn Portuguese");
  const [tasks] = await readPassages(owner.id, origin.id);
  const [incoming] = await readPassages(owner.id, destination.id);
  requireTestCondition(
    tasks !== undefined && incoming !== undefined,
    "Both quests have Tasks",
  );
  const task = await data.task(origin, "Buy a Portuguese phrasebook", cadence);
  return { owner, origin, destination, tasks, incoming, task };
}

export { twoGrimoires };
