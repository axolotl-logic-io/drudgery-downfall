// A morning with two daily tasks missed at two midnights, for the health and
// Badlands fight tests, and the check-offs the tests make in it.

import { eq } from "drizzle-orm";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { markTaskPeriod } from "@/server/features/streaks/streak-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { localDate, startOfDate } from "@/util/shared/local-date.ts";

const TASK_AGE_DAYS = 20;

interface MissedMorning {
  readonly owner: User;
  readonly grimoire: Grimoire;
  readonly tasksPassage: PassageId;
  readonly stretch: Task;
  readonly floss: Task;
}

// The user's health began at the start of the day before yesterday.
async function healthFromTwoDaysAgo(user: User): Promise<void> {
  const twoDaysAgo = daysFromNow(-2);
  await getDb()
    .update(users)
    .set({
      healthSince: startOfDate(localDate(twoDaysAgo, "UTC"), "UTC"),
    })
    .where(eq(users.id, user.id));
}

// The owner's grimoire with two daily tasks, Stretch and Floss, added weeks ago
// and never checked off, and their health begun two days ago: so two midnights
// have passed with both missed.
async function missedMorning(): Promise<MissedMorning> {
  const owner = await testUser();
  const data = testData(owner);
  const grimoire = await data.grimoire("Morning");
  const stretch = await data.task(grimoire, "Stretch", "daily");
  const floss = await data.task(grimoire, "Floss", "daily");
  const starting = await startingPassages(owner.id, grimoire.id);
  await getDb()
    .update(tasks)
    .set({ createdAt: daysFromNow(-TASK_AGE_DAYS) })
    .where(eq(tasks.grimoireId, grimoire.id));
  await healthFromTwoDaysAgo(owner);
  return { owner, grimoire, tasksPassage: starting.tasks.id, stretch, floss };
}

// When the fixed-instant tests read: noon UTC on Tuesday 10 March
// 2026, with the owner's health begun at the start of the 8th and their
// tasks added weeks before, so two midnights have passed with both missed.
const NOW = new Date("2026-03-10T12:00:00Z");
const HEALTH_SINCE = new Date("2026-03-08T00:00:00Z");
const ADDED = new Date("2026-02-18T00:00:00Z");

// Moves the owner's health and tasks to the fixed instants above.
async function atFixedInstants({
  owner,
  grimoire,
}: MissedMorning): Promise<void> {
  const db = getDb();
  await db
    .update(users)
    .set({ healthSince: HEALTH_SINCE })
    .where(eq(users.id, owner.id));
  await db
    .update(tasks)
    .set({ createdAt: ADDED, recurringSince: ADDED })
    .where(eq(tasks.grimoireId, grimoire.id));
}

// The same, with the owner fighting the Glutton since their health began.
async function fightingAtFixedInstants(setup: MissedMorning): Promise<void> {
  await atFixedInstants(setup);
  await seedFight(setup.owner, GLUTTON.id, HEALTH_SINCE);
}

function check(
  { owner, grimoire, tasksPassage }: MissedMorning,
  task: Task,
  isCheckedOff: boolean,
  by: User = owner,
): ReturnType<typeof writePassageContents> {
  return writePassageContents(by.id, grimoire.id, tasksPassage, {
    kind: "check",
    id: task.id,
    checkedOff: isCheckedOff,
  });
}

// Checks Floss off, or unchecks it, for the day of localDate from Home's
// Streaks, at the fixed instant NOW.
async function markFloss(
  { owner, grimoire, floss }: MissedMorning,
  day: string,
  isDone: boolean,
  by: User = owner,
): Promise<void> {
  const marked = await markTaskPeriod(
    by.id,
    grimoire.id,
    { date: day, number: floss.taskNumber ?? 0, done: isDone },
    NOW,
  );
  if (marked.kind !== "saved") {
    throw new Error(`Floss was not marked for ${day}`);
  }
}

export type { MissedMorning };
export {
  atFixedInstants,
  check,
  fightingAtFixedInstants,
  HEALTH_SINCE,
  healthFromTwoDaysAgo,
  markFloss,
  missedMorning,
  NOW,
};
