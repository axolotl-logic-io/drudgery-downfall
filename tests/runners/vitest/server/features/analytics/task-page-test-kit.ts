import { taskChanges } from "#tests/runners/vitest/server/features/passages/task-changes-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import { MARK } from "./action-rows-test-kit.ts";

interface Page {
  readonly owner: User;
  readonly goalId: GoalId;
  readonly passageId: Passage["id"];
  readonly habits: Passage["id"];
  readonly counts: Passage["id"];
  readonly first: Task;
  readonly second: Task;
  readonly version: number;
}

async function page(): Promise<Page> {
  const { owner, goal, passageId, change } = await taskChanges();
  const { habits, tallies: counts } = await startingPassages(owner.id, goal.id);
  const first = await testData(owner).task(goal, `${MARK} first`);
  const second = await testData(owner).task(goal, `${MARK} second`);
  const { passage } = await change({ kind: "add", text: `${MARK} third` });
  return {
    owner,
    goalId: goal.id,
    passageId,
    habits: habits.id,
    counts: counts.id,
    first,
    second,
    version: passage?.version ?? 0,
  };
}

export type { Page };
export { page };
