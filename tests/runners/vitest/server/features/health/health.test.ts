import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  readActivity,
  readExperience,
} from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  gluttonMorning,
  HEALTH_SINCE,
  healthFrom,
  markFloss,
  missedMorning,
} from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import {
  addedAt,
  fromHome,
  fromPassage,
  NOW,
} from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { changeGoalStatus } from "@/server/features/goals/goal-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { goalMembers } from "@/server/shared/db/tables/goal-members.ts";
import { addDays, localDate, startOfDate } from "@/shared/local-date.ts";

const CHECK_OFF_DAMAGE = 2;

describe("a user's health", () => {
  test("on-time and late recurring check-offs hit during a fight", async () => {
    const morningGoal = await gluttonMorning();
    const { owner, goal, stretch } = morningGoal;
    await checkOffAt(
      owner,
      goal,
      { id: stretch.id, number: stretch.taskNumber ?? 0 },
      {
        at: new Date("2026-03-10T08:00:00Z"),
        timeZone: "UTC",
        cadence: "daily",
      },
    );
    await markFloss(morningGoal, "2026-03-09", true);
    const activity = await readActivity(owner.id, NOW);

    expect(activity.health).toBe(MAX_HEALTH - (2 * 2 - 1) * GLUTTON.missedRecurring);
    expect(activity.skirmish?.hitPointsLeft).toBe(GLUTTON.hitPoints - 2 * CHECK_OFF_DAMAGE);
  });

  test("a check-off for an earlier day earns, hits and takes back that day's damage, until it is unchecked", async () => {
    const morningGoal = await gluttonMorning();
    const { owner } = morningGoal;
    const today = "2026-03-10";
    const damaged = MAX_HEALTH - 2 * 2 * GLUTTON.missedRecurring;
    const { experience } = await readExperience(owner.id);

    await markFloss(morningGoal, addDays(today, -1), true);
    await markFloss(morningGoal, addDays(today, -2), true);
    let activity = await readActivity(owner.id, NOW);

    expect(activity.health).toBe(damaged + 2 * GLUTTON.missedRecurring);
    expect(activity.skirmish?.hitPointsLeft).toBe(GLUTTON.hitPoints - 2 * CHECK_OFF_DAMAGE);
    expect((await readExperience(owner.id)).experience).toBe(
      experience + 2 * EVENT_KIND_WEIGHTS["checking-off"],
    );

    await markFloss(morningGoal, addDays(today, -2), false);
    activity = await readActivity(owner.id, NOW);

    expect(activity.health).toBe(damaged + GLUTTON.missedRecurring);

    await markFloss(morningGoal, addDays(today, -1), false);
    activity = await readActivity(owner.id, NOW);

    expect(activity.health).toBe(damaged);
    expect((await readExperience(owner.id)).experience).toBe(experience);
  });

  test("an old day counts in the fight that it is part of, and a day before the fight doesn't", async () => {
    const morningGoal = await missedMorning();
    const { owner } = morningGoal;
    const today = localDate(new Date(), "UTC");
    const fightDays = 10;
    const fightSince = startOfDate(addDays(today, -fightDays), "UTC");
    await addedAt(morningGoal.goal, startOfDate(addDays(today, -2 * fightDays), "UTC"));
    await healthFrom(owner, fightSince);
    await seedFight(owner, GLUTTON.id, fightSince);
    // One-off work doesn't hurt this monster, but keeps it from leaving.
    const errands = await testData(owner).goal("Errands");
    const errand = await testData(owner).task(errands, "Call the bank");
    await checkOffAt(
      owner,
      errands,
      taskIdentity(errand),
      ...Array.from({ length: fightDays }, (_, day) => ({
        at: startOfDate(addDays(today, day - fightDays), "UTC"),
        timeZone: "UTC",
      })),
    );
    async function markDay(daysAgo: number): Promise<void> {
      const { kind } = await fromHome(owner, morningGoal, true, {
        task: morningGoal.floss,
        date: addDays(today, -daysAgo),
      });

      expect(kind).toBe("saved");
    }
    const damaged = MAX_HEALTH - fightDays * 2 * GLUTTON.missedRecurring;

    await markDay(fightDays + 1);

    await expect(readActivityNow(owner.id)).resolves.toMatchObject({
      health: damaged,
      skirmish: { hitPointsLeft: GLUTTON.hitPoints },
    });

    await markDay(fightDays - 1);

    await expect(readActivityNow(owner.id)).resolves.toMatchObject({
      health: damaged + GLUTTON.missedRecurring,
      skirmish: { hitPointsLeft: GLUTTON.hitPoints - CHECK_OFF_DAMAGE },
    });
  });

  test("a late recurring check-off takes back the damage for everyone", async () => {
    const morningGoal = await gluttonMorning();
    const { owner, goal } = morningGoal;
    const member = await testUser();
    await addMember(owner, goal.id, member);
    await healthFrom(member, HEALTH_SINCE);
    await getDb()
      .update(goalMembers)
      .set({ joinedAt: HEALTH_SINCE })
      .where(eq(goalMembers.userId, member.id));
    await seedFight(member, GLUTTON.id, HEALTH_SINCE);
    const [ownerBefore, memberBefore] = await Promise.all([
      readActivity(owner.id, NOW),
      readActivity(member.id, NOW),
    ]);

    expect(memberBefore.health).toBe(ownerBefore.health);

    await markFloss(morningGoal, "2026-03-09", true, member);
    const [activity, theirs] = await Promise.all([
      readActivity(owner.id, NOW),
      readActivity(member.id, NOW),
    ]);

    expect(activity.health).toBe(ownerBefore.health + GLUTTON.missedRecurring);
    expect(theirs.health).toBe(memberBefore.health + GLUTTON.missedRecurring);
    expect(activity.skirmish?.hitPointsLeft).toBe(GLUTTON.hitPoints);
    expect(theirs.skirmish?.hitPointsLeft).toBe(GLUTTON.hitPoints - 2);

    await markFloss(morningGoal, "2026-03-09", false);

    expect((await readActivity(owner.id, NOW)).health).toBe(ownerBefore.health);
    expect((await readActivity(member.id, NOW)).health).toBe(memberBefore.health);
  });

  test("a recurring check-off expires both health reads", async () => {
    const morningGoal = await missedMorning();
    const { owner, goal } = morningGoal;
    const member = await testUser();
    await addMember(owner, goal.id, member);

    await expect(
      doesWriteExpireRead(
        () => readActivityNow(owner.id),
        () => fromPassage(member, morningGoal, true),
      ),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(
        () => readActivityNow(member.id),
        () => fromPassage(owner, morningGoal, false),
      ),
    ).resolves.toBe(true);
  });

  test("a deleted goal does no damage", async () => {
    const { owner, goal } = await gluttonMorning();

    expect((await readActivity(owner.id, NOW)).health).toBe(
      MAX_HEALTH - 2 * 2 * GLUTTON.missedRecurring,
    );

    await changeGoalStatus(owner.id, goal.id, "deleted");

    const { health, skirmish } = await readActivity(owner.id, NOW);

    expect(health).toBe(MAX_HEALTH);
    expect(skirmish?.monster.id).toBe(GLUTTON.id);
  });
});
