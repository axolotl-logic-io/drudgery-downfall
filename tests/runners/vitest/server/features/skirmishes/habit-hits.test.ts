import { and, eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { type Morning, morning } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { taskIdentity } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { seedSkirmish } from "#tests/shared/test-database/stored-skirmish-test-kit.ts";
import { markHabitDay } from "@/server/features/streaks/streak-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { skirmishes } from "@/server/shared/db/tables/skirmishes.ts";
import { MS_PER_DAY } from "@/shared/constants/time.ts";
import { addDays, localDate } from "@/shared/local-date.ts";

const GNOME = sampleMonster("gnome");

async function fightHits({ owner }: Morning): Promise<readonly (string | null)[]> {
  const rows = await getDb()
    .select({ skirmish: skirmishes.code })
    .from(events)
    .leftJoin(skirmishes, eq(skirmishes.id, events.skirmishId))
    .where(and(eq(events.userId, owner.id), eq(events.event, "checking-off")));
  return rows.map(({ skirmish }) => skirmish);
}

function mark({ owner, goal, stretch }: Morning, daysAgo: number): ReturnType<typeof markHabitDay> {
  const now = new Date();
  const date = addDays(localDate(now, "UTC"), -daysAgo);
  const { number } = taskIdentity(stretch);
  return markHabitDay(owner.id, goal.id, { number, date, done: true }, now);
}

test("each time a habit is done today hits the fight", async () => {
  const started = await morning();
  const code = await seedSkirmish(started.owner);
  await mark(started, 0);
  await mark(started, 0);

  await expect(fightHits(started)).resolves.toStrictEqual([code, code]);
});

test("a habit done for a day that ended before the fight leaves it alone", async () => {
  const started = await morning();
  await seedSkirmish(started.owner);
  await mark(started, 1);

  await expect(fightHits(started)).resolves.toStrictEqual([null]);
});

test("a habit done for an earlier day of the fight hits it", async () => {
  const started = await morning();
  await seedFight(started.owner, GNOME.id, new Date(Date.now() - 2 * MS_PER_DAY));
  await mark(started, 1);

  await expect(fightHits(started)).resolves.toStrictEqual([expect.any(String)]);
});
