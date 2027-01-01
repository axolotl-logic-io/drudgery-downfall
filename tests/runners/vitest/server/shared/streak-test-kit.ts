import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { CheckOffDay } from "@/domain/features/passages/item.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { HabitGoal } from "@/domain/features/streaks/habit-goal.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { readHabitGoals } from "./home-reads-test-kit.ts";
import { fromPassage, type Morning, morning, NOW } from "./morning-test-kit.ts";

interface StreakMorning extends Morning {
  readonly water: Task;
}

async function morningTasks(cadence?: Cadence): Promise<StreakMorning> {
  const found = await morning(cadence);
  const water = await testData(found.owner).task(found.goal, "Water the plants");
  return { ...found, water };
}

async function checkedOffMorning(cadence?: Cadence): Promise<StreakMorning> {
  const found = await morningTasks(cadence);
  await Promise.all(
    [found.stretch, found.water].map((task) => fromPassage(found.owner, found, true, task)),
  );
  return found;
}

async function habitGoalOf(user: User, goal: Goal, now: Date): Promise<HabitGoal | undefined> {
  const read = await readHabitGoals(user.id, now);
  return read.find((each) => each.goal.id === goal.id);
}

async function habitsOf(user: User, goal: Goal, now: Date): Promise<readonly Task[]> {
  return (await habitGoalOf(user, goal, now))?.habits.map(({ habit }) => habit) ?? [];
}

async function streakAt(
  owner: User,
  goal: Goal,
  now: Date,
): Promise<{
  readonly today: string | undefined;
  readonly dates: readonly string[] | undefined;
  readonly done: boolean | undefined;
}> {
  const read = await habitGoalOf(owner, goal, now);
  const [stretch] = read?.habits ?? [];
  return {
    today: read?.today,
    dates: stretch?.days.map(({ date }) => date),
    done: stretch?.habit.checkedOff,
  };
}

const STREAKS_ADDED = new Date("2025-12-01T00:00:00Z");
const TOKYO = "Asia/Tokyo";
const TOKYO_MIDNIGHT = new Date("2026-03-10T15:00:00Z");

async function checkOffDays(
  owner: User,
  goal: Goal,
  number: number,
  now: Date = NOW,
): Promise<readonly CheckOffDay[] | undefined> {
  const read = await habitGoalOf(owner, goal, now);
  return read?.habits.find(({ habit }) => habit.taskNumber === number)?.days;
}

export {
  checkedOffMorning,
  checkOffDays,
  habitGoalOf,
  habitsOf,
  morningTasks,
  STREAKS_ADDED,
  streakAt,
  TOKYO,
  TOKYO_MIDNIGHT,
};
