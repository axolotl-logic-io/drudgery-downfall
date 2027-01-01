import { and, eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { type Morning, morning } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { taskIdentity } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { seedSkirmish } from "#tests/shared/test-database/stored-skirmish-test-kit.ts";
import { markHabitDay } from "@/server/features/streaks/streak-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { skirmishes } from "@/server/shared/db/tables/skirmishes.ts";
import { addDays, localDate } from "@/shared/local-date.ts";

async function skirmishHits({ owner }: Morning): Promise<readonly (string | null)[]> {
  const rows = await getDb()
    .select({ skirmish: skirmishes.code })
    .from(events)
    .leftJoin(skirmishes, eq(skirmishes.id, events.skirmishId))
    .where(and(eq(events.userId, owner.id), eq(events.event, "checking-off")));
  return rows.map(({ skirmish }) => skirmish);
}

test.for([
  { day: "today hits the skirmish", daysAgo: 0, isHit: true },
  { day: "an earlier day leaves the skirmish alone", daysAgo: 1, isHit: false },
])("each time a habit is done for $day", async ({ daysAgo, isHit }) => {
  const started = await morning();
  const { owner, goal, stretch } = started;
  const code = await seedSkirmish(owner);
  const now = new Date();
  const change = {
    number: taskIdentity(stretch).number,
    date: addDays(localDate(now, "UTC"), -daysAgo),
    done: true,
  };
  await markHabitDay(owner.id, goal.id, change, now);
  await markHabitDay(owner.id, goal.id, change, now);

  const hit = isHit ? code : null;
  await expect(skirmishHits(started)).resolves.toStrictEqual([hit, hit]);
});
