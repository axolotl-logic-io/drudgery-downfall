// The facts a user's activity is replayed from, which one statement reads.

import { eq, sql } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { testEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import {
  readActivity,
  readExperience,
} from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  atFixedInstants,
  fightingAtFixedInstants,
  HEALTH_SINCE,
  missedMorning,
  NOW,
} from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import { statementsOf } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { checkOffAt } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { saveTimeZone } from "@/server/features/accounts/user-writes.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

const TASKS = 2;
// The midnights between HEALTH_SINCE and NOW in a time zone.
const TWO_MIDNIGHTS = 2;
const THREE_MIDNIGHTS = 3;

describe("the facts of a user's activity", () => {
  // Los Angeles changed its clocks on 2026-03-08.
  test.for([
    ["UTC", TWO_MIDNIGHTS],
    ["Asia/Kolkata", TWO_MIDNIGHTS],
    ["Pacific/Kiritimati", THREE_MIDNIGHTS],
    ["America/Los_Angeles", THREE_MIDNIGHTS],
  ] as const)(
    "a task's days end at midnight in its owner's time zone, %s",
    async ([timeZone, missedDays]) => {
      const setup = await missedMorning();
      const { owner, grimoire } = setup;
      const member = await testUser();
      await saveTimeZone(owner.id, timeZone);
      await addMember(owner, grimoire.id, member);
      await fightingAtFixedInstants(setup);
      await getDb()
        .update(grimoireMembers)
        .set({ joinedAt: HEALTH_SINCE })
        .where(eq(grimoireMembers.userId, member.id));
      await seedFight(member, GLUTTON.id, HEALTH_SINCE);
      const health = MAX_HEALTH - missedDays * TASKS * GLUTTON.missedRecurring;

      expect((await readActivity(owner.id, NOW)).health).toBe(health);
      expect((await readActivity(member.id, NOW)).health).toBe(health);
    },
  );

  test("another member's check-off saves the day but gives the user no experience", async () => {
    const setup = await missedMorning();
    const { owner, grimoire, stretch } = setup;
    const member = await testUser();
    await addMember(owner, grimoire.id, member);
    await fightingAtFixedInstants(setup);
    const { experience: before } = await readExperience(owner.id);
    const theirsBefore = await readExperience(member.id);
    await checkOffAt(
      member,
      grimoire,
      { id: stretch.id, number: stretch.taskNumber ?? 0 },
      { at: new Date("2026-03-09T08:00:00Z"), timeZone: "UTC" },
    );
    const { health, experience } = await readActivity(owner.id, NOW);

    expect(health).toBe(MAX_HEALTH - (2 * TASKS - 1) * GLUTTON.missedRecurring);
    expect(experience.experience).toBe(before);
    expect(experience.counts["checking-off"]).toBe(0);
    expect((await readExperience(member.id)).counts["checking-off"]).toBe(
      theirsBefore.counts["checking-off"] + 1,
    );
  });

  test("a recurring task checked off with no date saved is still at stake", async () => {
    const setup = await missedMorning();
    const { owner, stretch, tasksPassage } = setup;
    await fightingAtFixedInstants(setup);
    await getDb()
      .update(tasks)
      .set({ checkedOff: true, checkedOffOn: null })
      .where(eq(tasks.id, stretch.id));

    expect((await readActivity(owner.id, NOW)).atStake).toStrictEqual([
      expect.objectContaining({
        tasks: [
          { text: "Stretch", passage: tasksPassage },
          { text: "Floss", passage: tasksPassage },
        ],
        health: -TASKS * GLUTTON.missedRecurring,
      }),
    ]);
  });

  test("times cut to milliseconds keep a fight started as health began", async () => {
    const setup = await missedMorning();
    const { owner } = setup;
    await fightingAtFixedInstants(setup);
    await getDb()
      .update(users)
      .set({
        healthSince: sql`${users.healthSince} + interval '0.0004 seconds'`,
      })
      .where(eq(users.id, owner.id));

    expect((await readActivity(owner.id, NOW)).fight?.monster.id).toBe(
      GLUTTON.id,
    );
  });

  test("says when the account doesn't exist", async () => {
    const missing = sampleUserId();
    const replay = await replayFrom(getDb(), missing, {
      clock: databaseInstant(NOW),
    });

    expect(replay).toMatchObject({
      found: false,
      now: NOW,
      openFight: undefined,
      grimoireIds: [],
    });
  });

  test("takes one statement, however much there is to read", async () => {
    const setup = await missedMorning();
    const { owner, grimoire, floss } = setup;
    const newcomer = await testUser();

    await expect(
      statementsOf(() => readActivityNow(newcomer.id)),
    ).resolves.toHaveLength(1);

    await atFixedInstants(setup);
    await seedFight(owner, GLUTTON.id, HEALTH_SINCE);
    const { essayId } = await testEssay(owner.id, grimoire.id, "Rivers");
    await getDb().insert(essayWordChanges).values({
      essayId,
      userId: owner.id,
      at: NOW,
      wordsBefore: 0,
      wordsAfter: 500,
      kind: "save",
      endsChange: true,
    });
    await getDb()
      .insert(events)
      .values({ userId: owner.id, event: "writing", source: essayId });
    await testData(owner).grimoire("Evening");
    await checkOffAt(
      owner,
      grimoire,
      { id: floss.id, number: floss.taskNumber ?? 0 },
      { at: HEALTH_SINCE, timeZone: "UTC", cadence: "daily" },
      { at: NOW, timeZone: "UTC", cadence: "daily" },
    );

    await expect(
      statementsOf(() => readActivityNow(owner.id)),
    ).resolves.toHaveLength(1);
  });
});
