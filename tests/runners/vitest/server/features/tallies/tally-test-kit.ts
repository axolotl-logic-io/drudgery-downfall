import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readGoalTallies,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { Tally } from "@/domain/features/tallies/tally.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";

interface Writing {
  readonly owner: User;
  readonly goal: Goal;
  readonly passage: Passage;
  readonly words: Tally;
}

async function writing(): Promise<Writing> {
  const owner = await testUser();
  const goal = await testData(owner).goal("Novel");
  const { tallies: passage } = await startingPassages(owner.id, goal.id);
  await writePassageContents(owner.id, goal.id, passage.id, {
    kind: "add",
    text: "Words written",
  });
  const [words] = (await readGoalTallies(owner.id, goal.id))?.tallies ?? [];
  if (words === undefined) {
    throw new Error("The tally was not saved");
  }
  return { owner, goal, passage, words };
}

async function tallyOf(user: User, goal: Goal): Promise<Tally | undefined> {
  return (await readGoalTallies(user.id, goal.id))?.tallies[0];
}

function increment(
  user: UserId,
  goal: GoalId,
  id: TaskId,
  amount: string,
): ReturnType<typeof writeTallyDay> {
  return writeTallyDay(user, goal, { kind: "increment", id, amount });
}

export { increment, tallyOf, writing };
