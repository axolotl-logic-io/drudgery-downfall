import { and, eq } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { createGoal } from "#tests/shared/create-goal-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { EssayAddress } from "@/domain/features/essays/essay-address.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import { GOAL_NAME } from "@/domain/features/goals/goal-name.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { addEssay } from "@/server/features/essays/essay-settings-writes.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalOwnedBy } from "@/server/shared/db/owner-scope.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { EVERY_DAY } from "@/shared/constants/schedules.ts";
import { readTasksNow, startingPassages } from "./page-reads-test-kit.ts";

/** The schedule of a habit for any day, once a day, week or month. */
function onceA(cadence: Cadence): Schedule {
  return { days: EVERY_DAY, aim: { times: 1, cadence } };
}

interface TestData {
  readonly goal: (name?: string, createdAt?: Date) => Promise<Goal>;
  /** Adds a task for any day, or a habit if there is a cadence. */
  readonly task: (goal: Goal, text: string, cadence?: Cadence) => Promise<Task>;
}

async function testGoal(owner: UserId, name: string, createdAt: Date | undefined): Promise<Goal> {
  const goal = await createGoal(owner, GOAL_NAME.parse(name));
  if (createdAt === undefined) {
    return goal;
  }
  await getDb()
    .update(goals)
    .set({ createdAt })
    .where(and(eq(goals.id, goal.id), goalOwnedBy(owner)));
  return { ...goal, createdAt };
}

async function testEssay(
  owner: UserId,
  goalId: GoalId,
  name: string,
  days?: readonly number[],
): Promise<EssayAddress> {
  const saved = await addEssay(owner, goalId, { name, ...(days !== undefined && { days }) });
  requireTestCondition(saved.kind === "saved", "The essay was not saved");
  return { goalId, essayId: saved.id };
}

async function writeAndReadPassage(
  ...[user, goalId, passageId, change]: Parameters<typeof writePassageContents>
): Promise<
  Awaited<ReturnType<typeof writePassageContents>> & {
    readonly passage?: {
      readonly version: number;
      readonly tasks: readonly Task[];
    };
  }
> {
  const written = await writePassageContents(user, goalId, passageId, change);
  if (written.kind !== "saved") {
    return written;
  }
  const tasks = await readTasksNow(user, goalId, passageId);
  return { ...written, passage: { version: written.version, tasks } };
}

async function testTask(owner: UserId, goal: Goal, text: string, cadence?: Cadence): Promise<Task> {
  const { habits, tasks } = await startingPassages(owner, goal.id);
  const { id } = cadence === undefined ? tasks : habits;
  const { passage } = await writeAndReadPassage(owner, goal.id, id, {
    kind: "add",
    text,
    schedule: cadence === undefined ? { days: EVERY_DAY } : onceA(cadence),
  });
  const task = passage?.tasks.at(-1);
  if (task === undefined) {
    throw new Error("The task was not saved");
  }
  return task;
}

function testData(user: User): TestData {
  return {
    goal: (name?: string, createdAt?: Date): Promise<Goal> =>
      testGoal(user.id, name ?? "Test goal", createdAt),
    task: (goal: Goal, text: string, cadence?: Cadence): Promise<Task> =>
      testTask(user.id, goal, text, cadence),
  };
}

export type { TestData };
export { onceA, testData, testEssay, writeAndReadPassage };
