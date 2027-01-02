import { and, eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  fromHome,
  fromPassage,
  type Morning,
  morning,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { seedSkirmish } from "#tests/shared/test-database/stored-skirmish-test-kit.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { addDays, localDate } from "@/shared/local-date.ts";

const TIMES = 20;
const AMOUNTS = Array.from({ length: 15 }, (_, index) => index + 1);
// More than a check-off can earn, so a new amount can't be the same by chance.
const SAVED_GOLD = 100;

function checkOffs({ owner }: Morning): ReturnType<typeof and> {
  return and(eq(events.userId, owner.id), eq(events.event, "checking-off"));
}

async function goldOf(started: Morning): Promise<readonly number[]> {
  const rows = await getDb().select({ gold: events.gold }).from(events).where(checkOffs(started));
  return rows.map(({ gold }) => gold);
}

describe("the gold that a check-off earns", () => {
  test.for([
    { name: "today", daysAgo: 0, isInFight: false },
    { name: "on an earlier day", daysAgo: 1, isInFight: false },
    { name: "in a fight", daysAgo: 0, isInFight: true },
  ])("is always a whole number from 1 to 15 $name", async ({ daysAgo, isInFight }) => {
    const started = await morning();
    if (isInFight) {
      await seedSkirmish(started.owner);
    }
    const date = addDays(localDate(new Date(), "UTC"), -daysAgo);
    await Array.fromAsync({ length: TIMES }, () =>
      fromHome(started.owner, started, true, { date }),
    );

    const earned = await goldOf(started);

    expect(earned).toHaveLength(TIMES);
    expect(earned.filter((gold) => !AMOUNTS.includes(gold))).toStrictEqual([]);
  });

  test("comes back unchanged when an uncheck is undone", async () => {
    const started = await morning();
    const { owner, goal, passageId } = started;
    await fromPassage(owner, started, true);
    await getDb().update(events).set({ gold: SAVED_GOLD }).where(checkOffs(started));
    const unchecked = await fromPassage(owner, started, false);
    requireTestCondition(unchecked.kind === "saved", "It stayed checked");

    await expect(goldOf(started)).resolves.toStrictEqual([]);

    await writePassageContents(owner.id, goal.id, passageId, {
      kind: "undo",
      version: unchecked.version,
    });

    await expect(goldOf(started)).resolves.toStrictEqual([SAVED_GOLD]);
  });
});
