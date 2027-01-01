import { eq } from "drizzle-orm";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { markHabitDay } from "@/server/features/streaks/streak-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { localDate } from "@/shared/local-date.ts";
import { taskIdentity } from "./stored-check-off-test-kit.ts";

const NOW = new Date("2026-03-10T12:00:00Z");

interface Morning {
  readonly owner: User;
  readonly goal: Goal;
  /** The collection of habits, where Stretch is. */
  readonly passageId: PassageId;
  readonly tasksId: PassageId;
  readonly stretch: Task;
}

async function morning(cadence: Cadence = "daily"): Promise<Morning> {
  const owner = await testUser();
  const data = testData(owner);
  const goal = await data.goal("Morning");
  const collections = await startingPassages(owner.id, goal.id);
  const stretch = await data.task(goal, "Stretch", cadence);
  return { owner, goal, passageId: collections.habits.id, tasksId: collections.tasks.id, stretch };
}

async function addedAt(goal: Goal, moment: Date, recurringSince = moment): Promise<void> {
  await getDb()
    .update(tasks)
    .set({ createdAt: moment, recurringSince })
    .where(eq(tasks.goalId, goal.id));
}

function fromPassage(
  user: User,
  { goal, passageId, tasksId, stretch }: Morning,
  isCheckedOff: boolean,
  task: Task = stretch,
): ReturnType<typeof writePassageContents> {
  return writePassageContents(user.id, goal.id, task.recurring ? passageId : tasksId, {
    kind: "check",
    id: task.id,
    checkedOff: isCheckedOff,
  });
}

interface HomeMark {
  readonly task?: Task;
  readonly now?: Date;
  readonly date?: string;
}

function fromHome(
  user: User,
  { goal, stretch }: Morning,
  isCheckedOff: boolean,
  { task = stretch, now = new Date(), date = localDate(now, "UTC") }: HomeMark = {},
): ReturnType<typeof markHabitDay> {
  const { number } = taskIdentity(task);
  return markHabitDay(user.id, goal.id, { number, date, done: isCheckedOff }, now);
}

export type { Morning };
export { addedAt, fromHome, fromPassage, morning, NOW };
