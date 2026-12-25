// A grimoire with a recurring task, its check-off history, and the instants the
// streak tests read it at.
import { eq } from "drizzle-orm";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import {
  readTasksNow,
  startingPassages,
} from "#tests/shared/test-database/page-reads-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { StreakGrimoire } from "@/domain/features/streaks/streak-grimoire.ts";
import type {
  Cadence,
  TaskHistory,
  TrackedTask,
} from "@/domain/features/streaks/streaks.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { readStreakGrimoires } from "./home-reads-test-kit.ts";

interface Morning {
  readonly owner: User;
  readonly grimoire: Grimoire;
  readonly tasksPassage: Passage;
  readonly stretch: Task;
  readonly water: Task;
}

// The owner's grimoire with two tasks: Stretch, recurring with the cadence,
// daily unless given, and Water, a one-off.
async function morningTasks(cadence: Cadence = "daily"): Promise<Morning> {
  const owner = await testUser();
  const grimoire = await testData(owner).grimoire("Morning");
  const { tasks: tasksPassage } = await startingPassages(owner.id, grimoire.id);
  // Added one after the other, so Stretch takes the first task number.
  await writePassageContents(owner.id, grimoire.id, tasksPassage.id, {
    kind: "add",
    text: "Stretch",
    cadence,
  });
  await writePassageContents(owner.id, grimoire.id, tasksPassage.id, {
    kind: "add",
    text: "Water the plants",
  });
  const [stretch, water] = await readTasksNow(
    owner.id,
    grimoire.id,
    tasksPassage.id,
  );
  if (stretch === undefined || water === undefined) {
    throw new Error("The tasks were not saved");
  }
  return { owner, grimoire, tasksPassage, stretch, water };
}

// The owner's grimoire with two tasks checked off today: Stretch, recurring
// with the cadence, daily unless given, and Water, a one-off.
async function checkedOffMorning(cadence: Cadence = "daily"): Promise<Morning> {
  const found = await morningTasks(cadence);
  const { owner, grimoire, tasksPassage, stretch, water } = found;
  await Promise.all(
    [stretch, water].map(({ id }) =>
      writePassageContents(owner.id, grimoire.id, tasksPassage.id, {
        kind: "check",
        id,
        checkedOff: true,
      }),
    ),
  );
  return found;
}

// The grimoire's tasks, in the owner's time zone, as though added at the
// moment, and repeating since then unless given another.
async function addedAt(
  grimoire: Grimoire,
  moment: Date,
  recurringSince = moment,
): Promise<void> {
  await getDb()
    .update(tasks)
    .set({ createdAt: moment, recurringSince })
    .where(eq(tasks.grimoireId, grimoire.id));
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
    dates: read?.history.checkOffs.find(
      ({ number }) => number === stretch?.number,
    )?.dates,
    done: stretch?.done,
  };
}

// When the tasks of the streaks below were added, well before any instant
// they are read at.
const STREAKS_ADDED = new Date("2025-12-01T00:00:00Z");
// The instant most streaks below are read at: noon UTC on Tuesday 10 March
// 2026.
const NOW = new Date("2026-03-10T12:00:00Z");
// Tokyo keeps UTC+9 all year, so the midnight that starts its 11 March is
// 15:00 UTC on the 10th.
const TOKYO = "Asia/Tokyo";
// Kiritimati is 14 hours ahead of UTC, so the midnight that starts its 11
// March is 10:00 UTC on the 10th.
const KIRITIMATI = "Pacific/Kiritimati";
const KIRITIMATI_MIDNIGHT = new Date("2026-03-10T10:00:00Z");
const TOKYO_MIDNIGHT = new Date("2026-03-10T15:00:00Z");
// New York moves its clocks from 02:00 EST to 03:00 EDT on Sunday 8 March
// 2026, so that day lasts 23 hours, and the midnight that ends it is 04:00
// UTC on the 9th, not 05:00 as the midnight that started it was.
const NEW_YORK = "America/New_York";
const NEW_YORK_MONDAY = new Date("2026-03-09T04:00:00Z");
// Days after a week's Monday.
const THURSDAY = 3;
const SUNDAY = 6;

// The dates of a task's check-offs in the grimoire's history, read at the
// instant now, NOW unless given.
async function checkOffDates(
  owner: User,
  grimoire: Grimoire,
  number: number,
  now: Date = NOW,
): Promise<readonly string[] | undefined> {
  const history = await historyOf(owner, grimoire, now);
  return history?.checkOffs.find((each) => each.number === number)?.dates;
}

export type { Morning };
export {
  addedAt,
  checkedOffMorning,
  checkOffDates,
  historyOf,
  KIRITIMATI,
  KIRITIMATI_MIDNIGHT,
  morningTasks,
  NEW_YORK,
  NEW_YORK_MONDAY,
  NOW,
  recurringTasksOf,
  STREAKS_ADDED,
  SUNDAY,
  streakAt,
  streakGrimoireOf,
  THURSDAY,
  TOKYO,
  TOKYO_MIDNIGHT,
};
