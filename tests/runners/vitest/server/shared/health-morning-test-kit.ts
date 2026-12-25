// A morning with two daily tasks that nobody checked off, for the health and
// Badlands fight tests, now and at fixed instants.

import { eq } from "drizzle-orm";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { localDate, startOfDate } from "@/util/shared/local-date.ts";
import {
  addedAt,
  fromHome,
  type Morning,
  morning,
  NOW,
} from "./morning-test-kit.ts";

const TASK_AGE_DAYS = 20;

interface MissedMorning extends Morning {
  readonly floss: Task;
}

// The Morning grimoire with a second daily task, Floss.
async function twoDailyTasks(): Promise<MissedMorning> {
  const found = await morning();
  const floss = await testData(found.owner).task(
    found.grimoire,
    "Floss",
    "daily",
  );
  return { ...found, floss };
}

async function healthFrom(user: User, since: Date): Promise<void> {
  await getDb()
    .update(users)
    .set({ healthSince: since })
    .where(eq(users.id, user.id));
}

// The user's health began at the start of the day before yesterday.
function healthFromTwoDaysAgo(user: User): Promise<void> {
  return healthFrom(
    user,
    startOfDate(localDate(daysFromNow(-2), "UTC"), "UTC"),
  );
}

// The two tasks added weeks ago and repeating since now, with the owner's
// health begun two days ago.
async function missedMorning(): Promise<MissedMorning> {
  const found = await twoDailyTasks();
  await getDb()
    .update(tasks)
    .set({ createdAt: daysFromNow(-TASK_AGE_DAYS) })
    .where(eq(tasks.grimoireId, found.grimoire.id));
  await healthFromTwoDaysAgo(found.owner);
  return found;
}

// The fixed-instant tests read at NOW, with the owner's health begun at the
// start of the 8th and their tasks added weeks before, so two midnights have
// passed with both missed.
const HEALTH_SINCE = new Date("2026-03-08T00:00:00Z");
const ADDED = new Date("2026-02-18T00:00:00Z");

async function fixedMorning(): Promise<MissedMorning> {
  const found = await twoDailyTasks();
  await addedAt(found.grimoire, ADDED);
  await healthFrom(found.owner, HEALTH_SINCE);
  return found;
}

// The same, with the owner fighting the Glutton since their health began.
async function gluttonMorning(): Promise<MissedMorning> {
  const found = await fixedMorning();
  await seedFight(found.owner, GLUTTON.id, HEALTH_SINCE);
  return found;
}

// Checks Floss off, or unchecks it, for the day from Home's Streaks, at the
// fixed instant NOW.
async function markFloss(
  setup: MissedMorning,
  day: string,
  isDone: boolean,
  by: User = setup.owner,
): Promise<void> {
  const marked = await fromHome(by, setup, isDone, {
    task: setup.floss,
    date: day,
    now: NOW,
  });
  if (marked.kind !== "saved") {
    throw new Error(`Floss was not marked for ${day}`);
  }
}

export type { MissedMorning };
export {
  fixedMorning,
  gluttonMorning,
  HEALTH_SINCE,
  healthFrom,
  healthFromTwoDaysAgo,
  markFloss,
  missedMorning,
};
