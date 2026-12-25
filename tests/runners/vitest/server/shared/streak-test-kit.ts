import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type {
  Cadence,
  TaskHistory,
  TrackedTask,
} from "@/domain/features/streaks/streaks.ts";
import { readStreakGrimoires } from "./home-reads-test-kit.ts";
import { fromPassage, type Morning, morning, NOW } from "./morning-test-kit.ts";

interface StreakMorning extends Morning {
  readonly water: Task;
}

async function morningTasks(cadence?: Cadence): Promise<StreakMorning> {
  const found = await morning(cadence);
  const water = await testData(found.owner).task(
    found.grimoire,
    "Water the plants",
  );
  return { ...found, water };
}

async function checkedOffMorning(cadence?: Cadence): Promise<StreakMorning> {
  const found = await morningTasks(cadence);
  await Promise.all(
    [found.stretch, found.water].map((task) =>
      fromPassage(found.owner, found, true, task),
    ),
  );
  return found;
}

async function streakGrimoireOf(
  user: User,
  grimoire: Grimoire,
  now: Date,
): Promise<StreakGrimoire | undefined> {
  const read = await readStreakGrimoires(user.id, now);
  return read.find((each) => each.grimoire.id === grimoire.id);
}

async function historyOf(
  user: User,
  grimoire: Grimoire,
  now: Date,
): Promise<TaskHistory | undefined> {
  return (await streakGrimoireOf(user, grimoire, now))?.history;
}

async function recurringTasksOf(
  user: User,
  grimoire: Grimoire,
  now: Date,
): Promise<readonly TrackedTask[]> {
  return (await streakGrimoireOf(user, grimoire, now))?.tasks ?? [];
}

function datesOf(
  history: TaskHistory | undefined,
  number: number | undefined,
): readonly string[] | undefined {
  return history?.checkOffs.find((each) => each.number === number)?.dates;
}

async function streakAt(
  owner: User,
  grimoire: Grimoire,
  now: Date,
): Promise<{
  readonly today: string | undefined;
  readonly dates: readonly string[] | undefined;
  readonly done: boolean | undefined;
}> {
  const read = await streakGrimoireOf(owner, grimoire, now);
  const [stretch] = read?.tasks ?? [];
  return {
    today: read?.history.today,
    dates: datesOf(read?.history, stretch?.number),
    done: stretch?.done,
  };
}

const STREAKS_ADDED = new Date("2025-12-01T00:00:00Z");
const TOKYO = "Asia/Tokyo";
const TOKYO_MIDNIGHT = new Date("2026-03-10T15:00:00Z");

async function checkOffDates(
  owner: User,
  grimoire: Grimoire,
  number: number,
  now: Date = NOW,
): Promise<readonly string[] | undefined> {
  return datesOf(await historyOf(owner, grimoire, now), number);
}

export {
  checkedOffMorning,
  checkOffDates,
  historyOf,
  morningTasks,
  recurringTasksOf,
  STREAKS_ADDED,
  streakAt,
  streakGrimoireOf,
  TOKYO,
  TOKYO_MIDNIGHT,
};
