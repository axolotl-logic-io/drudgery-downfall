// Health replay through the real reads and writes.

import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import {
  readActivity,
  readExperience,
} from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  atFixedInstants,
  check,
  fightingAtFixedInstants,
  HEALTH_SINCE,
  healthFromTwoDaysAgo,
  markFloss,
  missedMorning,
  NOW,
} from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { checkOffAt } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { sampleUserId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { GLUTTON, GNOME } from "#tests/shared/fight-view-test-kit.ts";
import { addMember } from "#tests/shared/stored-members-test-kit.ts";
import { daysFromNow } from "#tests/shared/test-database/days-from-now-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import { HEALING, MAX_HEALTH } from "@/data/features/health/health.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";
import { changeGrimoireStatus } from "@/server/features/grimoires/grimoire-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { writePassageContents } from "@/server/features/passages/task-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { grimoireMembers } from "@/server/shared/db/tables/grimoire-members.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { addDays } from "@/util/shared/local-date.ts";

const CHECK_OFF_DAMAGE = 2;

describe("a user's health", () => {
  test("on-time and late recurring check-offs hit during a fight", async () => {
    const morningGrimoire = await missedMorning();
    const { owner, grimoire, stretch } = morningGrimoire;
    await fightingAtFixedInstants(morningGrimoire);
    await checkOffAt(
      owner,
      grimoire,
      { id: stretch.id, number: stretch.taskNumber ?? 0 },
      {
        at: new Date("2026-03-10T08:00:00Z"),
        timeZone: "UTC",
        cadence: "daily",
      },
    );
    await markFloss(morningGrimoire, "2026-03-09", true);
    const activity = await readActivity(owner.id, NOW);

    expect(activity.fight?.healingToday).toBe(2 * HEALING);
    expect(activity.fight?.hitPointsLeft).toBe(
      GLUTTON.hitPoints - 2 * CHECK_OFF_DAMAGE,
    );
    expect(activity.atStake).toStrictEqual([
      expect.objectContaining({
        tasks: [expect.objectContaining({ text: "Floss" })],
      }),
    ]);
  });

  // Issue #1296's first and second scenarios.
  test("a check-off for an earlier day earns, hits and takes back that day's damage, until it is unchecked", async () => {
    const morningGrimoire = await missedMorning();
    const { owner } = morningGrimoire;
    await fightingAtFixedInstants(morningGrimoire);
    const today = "2026-03-10";
    const damaged = MAX_HEALTH - 2 * 2 * GLUTTON.missedRecurring;
    const { experience } = await readExperience(owner.id);

    // Yesterday, and the day before it, two days late.
    await markFloss(morningGrimoire, addDays(today, -1), true);
    await markFloss(morningGrimoire, addDays(today, -2), true);
    let activity = await readActivity(owner.id, NOW);

    expect(activity.health).toBe(
      damaged + 2 * (GLUTTON.missedRecurring + HEALING),
    );
    expect(activity.fight?.hitPointsLeft).toBe(
      GLUTTON.hitPoints - 2 * CHECK_OFF_DAMAGE,
    );
    expect((await readExperience(owner.id)).experience).toBe(
      experience + 2 * EVENT_KIND_WEIGHTS["checking-off"],
    );

    await markFloss(morningGrimoire, addDays(today, -2), false);
    activity = await readActivity(owner.id, NOW);

    expect(activity.health).toBe(damaged + GLUTTON.missedRecurring + HEALING);

    await markFloss(morningGrimoire, addDays(today, -1), false);
    activity = await readActivity(owner.id, NOW);

    expect(activity.health).toBe(damaged);
    expect((await readExperience(owner.id)).experience).toBe(experience);
  });

  // Issue #1296's third scenario.
  test("a late recurring check-off takes back the damage and heals everyone", async () => {
    const morningGrimoire = await missedMorning();
    const { owner, grimoire } = morningGrimoire;
    await fightingAtFixedInstants(morningGrimoire);
    const member = await testUser();
    await addMember(owner, grimoire.id, member);
    // The member's health, like the owner's, began on the 8th, when they
    // had already joined, so both missed tasks damaged them too.
    await getDb()
      .update(users)
      .set({ healthSince: HEALTH_SINCE })
      .where(eq(users.id, member.id));
    await getDb()
      .update(grimoireMembers)
      .set({ joinedAt: HEALTH_SINCE })
      .where(eq(grimoireMembers.userId, member.id));
    await seedFight(member, GLUTTON.id, HEALTH_SINCE);
    const [ownerBefore, memberBefore] = await Promise.all([
      readActivity(owner.id, NOW),
      readActivity(member.id, NOW),
    ]);

    expect(memberBefore.health).toBe(ownerBefore.health);

    await markFloss(morningGrimoire, "2026-03-09", true, member);
    const [activity, theirs] = await Promise.all([
      readActivity(owner.id, NOW),
      readActivity(member.id, NOW),
    ]);

    expect(activity.health).toBe(
      ownerBefore.health + GLUTTON.missedRecurring + HEALING,
    );
    expect(theirs.health).toBe(
      memberBefore.health + GLUTTON.missedRecurring + HEALING,
    );
    expect(activity.fight?.hitPointsLeft).toBe(GLUTTON.hitPoints);
    expect(theirs.fight?.hitPointsLeft).toBe(GLUTTON.hitPoints - 2);

    await markFloss(morningGrimoire, "2026-03-09", false);

    expect((await readActivity(owner.id, NOW)).health).toBe(ownerBefore.health);
    expect((await readActivity(member.id, NOW)).health).toBe(
      memberBefore.health,
    );
  });

  test("unchecking takes back healing outside a fight", async () => {
    const setup = await missedMorning();
    const { owner, grimoire } = setup;
    await atFixedInstants(setup);
    const startedAt = new Date("2026-01-01T00:00:00Z");
    await getDb()
      .update(tasks)
      .set({ createdAt: startedAt, recurringSince: startedAt })
      .where(eq(tasks.grimoireId, grimoire.id));
    await seedFight(owner, GLUTTON.id, startedAt);

    await markFloss(setup, "2026-03-09", true);
    const healed = await readActivity(owner.id, NOW);

    expect(healed.health).toBe(HEALING);
    expect(healed.fight).toBeUndefined();

    await markFloss(setup, "2026-03-09", false);

    expect((await readActivity(owner.id, NOW)).health).toBe(0);
  });

  test("a recurring check-off expires both health reads and Undo restores the original healing", async () => {
    const morningGrimoire = await missedMorning();
    const { owner, grimoire, stretch, tasksPassage } = morningGrimoire;
    const member = await testUser();
    await addMember(owner, grimoire.id, member);
    await healthFromTwoDaysAgo(member);
    const yesterday = daysFromNow(-1);
    await seedFight(owner, GNOME.id, yesterday);
    await seedFight(member, GNOME.id, yesterday);
    const wounded = MAX_HEALTH - GNOME.bite;

    await expect(
      doesWriteExpireRead(
        () => readActivityNow(owner.id),
        () => check(morningGrimoire, stretch, true, member),
      ),
    ).resolves.toBe(true);
    expect((await readActivityNow(owner.id)).health).toBe(wounded + HEALING);
    expect((await readActivityNow(member.id)).health).toBe(wounded + HEALING);

    await expect(
      doesWriteExpireRead(
        () => readActivityNow(member.id),
        () => check(morningGrimoire, stretch, false),
      ),
    ).resolves.toBe(true);

    const { tasks: passage } = await startingPassages(owner.id, grimoire.id);

    expect((await readActivityNow(owner.id)).health).toBe(wounded);
    expect((await readActivityNow(member.id)).health).toBe(wounded);

    const laterMember = await testUser();
    await addMember(owner, grimoire.id, laterMember);
    await healthFromTwoDaysAgo(laterMember);
    await seedFight(laterMember, GNOME.id, yesterday);

    expect(
      (
        await writePassageContents(owner.id, grimoire.id, tasksPassage, {
          kind: "undo",
          version: passage.version,
        })
      ).kind,
    ).toBe("saved");
    expect((await readActivityNow(owner.id)).health).toBe(wounded + HEALING);
    expect((await readActivityNow(member.id)).health).toBe(wounded + HEALING);
    expect((await readActivityNow(laterMember.id)).health).toBe(wounded);
  });

  test("an account that no longer exists reads as a new one, at the instant asked for", async () => {
    const missing = sampleUserId();

    await expect(readActivity(missing, NOW)).resolves.toMatchObject({
      health: MAX_HEALTH,
      atStake: [],
      experience: { counts: NO_EVENTS, experience: 0 },
    });
    await expect(readActivityNow(missing)).resolves.toMatchObject({
      health: MAX_HEALTH,
      atStake: [],
      experience: { counts: NO_EVENTS, experience: 0 },
    });
  });

  test("a deleted grimoire does no damage", async () => {
    const { owner, grimoire } = await missedMorning();

    await expect(
      changeFight(owner.id, { kind: "start", monster: GNOME.id }),
    ).resolves.toBe("saved");

    await changeGrimoireStatus(owner.id, grimoire.id, "deleted");
    const activity = await readActivityNow(owner.id);

    expect(activity.atStake).toStrictEqual([
      expect.objectContaining({ kind: "bite", health: -GNOME.bite }),
    ]);
    expect(activity.health).toBe(MAX_HEALTH);
  });
});
