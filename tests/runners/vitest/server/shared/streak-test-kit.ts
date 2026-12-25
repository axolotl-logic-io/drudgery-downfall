// A grimoire with a recurring task, its check-off history, and the instants the
// streak tests read it at.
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

// The Morning grimoire with a second task, Water, a one-off.
async function morningTasks(cadence?: Cadence): Promise<StreakMorning> {
  const found = await morning(cadence);
  const water = await testData(found.owner).task(
    found.grimoire,
    "Water the plants",
  );
  return { ...found, water };
}

// The same, with both tasks checked off today.
async function checkedOffMorning(cadence?: Cadence): Promise<StreakMorning> {
  const found = await morningTasks(cadence);
  await Promise.all(
    [found.stretch, found.water].map((task) =>
      fromPassage(found.owner, found, true, task),
    ),
  );
  return found;
}

// The grimoire as Home's table of streaks shows it to user at the instant now,
// or undefined when it has no recurring task or isn't open to them.
async function streakGrimoireOf(
  user: User,
  grimoire: Grimoire,
  now: Date,
): Promise<StreakGrimoire | undefined> {
  const read = await readStreakGrimoires(user.id, now);
  return read.find((each) => each.grimoire.id === grimoire.id);
}

// The grimoire's check-off history as user reads it at the instant now.
async function historyOf(
  user: User,
  grimoire: Grimoire,
  now: Date,
): Promise<TaskHistory | undefined> {
  return (await streakGrimoireOf(user, grimoire, now))?.history;
}

// The grimoire's recurring tasks as Home shows them to user at the instant now.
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

// Stretch's check-off dates and today in the owner's time zone, and
// whether it is done, read at the instant now.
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

// When the tasks of the streaks below were added, well before any instant
// they are read at.
const STREAKS_ADDED = new Date("2025-12-01T00:00:00Z");
// Tokyo keeps UTC+9 all year, so the midnight that starts its 11 March is
// 15:00 UTC on the 10th.
const TOKYO = "Asia/Tokyo";
const TOKYO_MIDNIGHT = new Date("2026-03-10T15:00:00Z");

// The dates of a task's check-offs in the grimoire's history, read at the
// instant now, NOW unless given.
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
