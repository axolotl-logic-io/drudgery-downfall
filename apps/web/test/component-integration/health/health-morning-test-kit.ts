// A morning with two daily tasks missed at two midnights, for the health and
// Badlands fight tests, and the check-offs the tests make in it.

import { eq } from "drizzle-orm";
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
import { GLUTTON } from "../../support/fights-test-kit.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { seedFight } from "../../support/test-database/fight-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";

const TASK_AGE_DAYS = 20;

interface Morning {
  readonly owner: User;
  readonly quest: Grimoire;
  readonly tasksPassage: PassageId;
  readonly stretch: Task;
  readonly floss: Task;
}

// The user's health began at the start of the day before yesterday.
async function healthFromTwoDaysAgo(user: User): Promise<void> {
  const twoDaysAgo = await testDatabaseTime(-2);
  await getDb()
    .update(users)
    .set({
      healthSince: startOfDate(localDate(twoDaysAgo, "UTC"), "UTC"),
    })
    .where(eq(users.id, user.id));
}

// The owner's quest with two daily tasks, Stretch and Floss, added weeks
// ago and never checked off, and their health begun two days ago: so two
// midnights have passed with both missed.
async function morning(): Promise<Morning> {
  const owner = await testUser();
  const data = testData(owner);
  const quest = await data.quest("Morning");
  const stretch = await data.task(quest, "Stretch", "daily");
  const floss = await data.task(quest, "Floss", "daily");
  const [tasksPassage] = await readPassages(owner.id, quest.id);
  if (tasksPassage === undefined) {
    throw new Error("The starting lists were not saved");
  }
  await getDb()
    .update(tasks)
    .set({ createdAt: await testDatabaseTime(-TASK_AGE_DAYS) })
    .where(eq(tasks.questId, quest.id));
  await healthFromTwoDaysAgo(owner);
  return { owner, quest, tasksPassage: tasksPassage.id, stretch, floss };
}

// When the fixed-instant tests read: noon UTC on Tuesday 10 March
// 2026, with the owner's health begun at the start of the 8th and their
// tasks added weeks before, so two midnights have passed with both missed.
const NOW = new Date("2026-03-10T12:00:00Z");
const HEALTH_SINCE = new Date("2026-03-08T00:00:00Z");
const ADDED = new Date("2026-02-18T00:00:00Z");

// Moves the owner's health and tasks to the fixed instants above.
async function atFixedInstants({ owner, quest }: Morning): Promise<void> {
  const db = getDb();
  await db
    .update(users)
    .set({ healthSince: HEALTH_SINCE })
    .where(eq(users.id, owner.id));
  await db
    .update(tasks)
    .set({ createdAt: ADDED, recurringSince: ADDED })
    .where(eq(tasks.questId, quest.id));
}

// The same, with the owner fighting the Glutton since their health began.
async function fightingAtFixedInstants(setup: Morning): Promise<void> {
  await atFixedInstants(setup);
  await seedFight(setup.owner, GLUTTON.id, HEALTH_SINCE);
}

function check(
  { owner, quest, tasksPassage }: Morning,
  task: Task,
  isCheckedOff: boolean,
  by: User = owner,
): Promise<unknown> {
  return writePassageContents(by.id, quest.id, tasksPassage, {
    kind: "check",
    id: task.id,
    checkedOff: isCheckedOff,
  });
}

// Checks Floss off, or unchecks it, for the day of localDate from Home's
// Streaks, at the fixed instant NOW.
async function markFloss(
  { owner, quest, floss }: Morning,
  day: string,
  isDone: boolean,
  by: User = owner,
): Promise<void> {
  const marked = await markTaskPeriod(
    by.id,
    quest.id,
    { date: day, number: floss.taskNumber ?? 0, done: isDone },
    NOW,
  );
  if (marked.result !== "saved") {
    throw new Error(`Floss was not marked for ${day}`);
  }
}

export {
  atFixedInstants,
  check,
  fightingAtFixedInstants,
  HEALTH_SINCE,
  healthFromTwoDaysAgo,
  markFloss,
  morning,
  NOW,
};
