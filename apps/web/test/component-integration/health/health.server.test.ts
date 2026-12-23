// Health replay through the real reads and writes.

import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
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
import { parseUserId } from "@/shared/text/ids.ts";
import { addDays } from "@/util/shared/local-date.ts";
import { GLUTTON, GNOME } from "../../support/fights-test-kit.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { checkOffAt } from "../../support/test-database/check-off-test-kit.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import {
  readActivity,
  readExperience,
} from "../../support/test-database/experience-test-kit.ts";
import { seedFight } from "../../support/test-database/fight-test-kit.ts";
import { readPassages } from "../../support/test-database/page-reads-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";
import {
  atFixedInstants,
  check,
  fightingAtFixedInstants,
  HEALTH_SINCE,
  healthFromTwoDaysAgo,
  markFloss,
  morning,
  NOW,
} from "./health-morning-test-kit.ts";

const CHECK_OFF_DAMAGE = 2;

describe("use_case_health", () => {
  test("each midnight a recurring task passed unchecked does damage on the day it ended", async () => {
    const morningGrimoire = await morning();
    const { owner, tasksPassage } = morningGrimoire;
    await fightingAtFixedInstants(morningGrimoire);
    const activity = await readActivity(owner.id, NOW);

    expect(activity.health).toBe(MAX_HEALTH - 2 * 2 * GLUTTON.missedRecurring);
    expect(activity.atStake).toStrictEqual([
      expect.objectContaining({
        tasks: [
          { text: "Stretch", list: tasksPassage },
          { text: "Floss", list: tasksPassage },
        ],
        health: -2 * GLUTTON.missedRecurring,
      }),
    ]);
  });

  test("on-time and late recurring check-offs hit during a fight", async () => {
    const morningGrimoire = await morning();
    const { owner, quest, stretch } = morningGrimoire;
    await fightingAtFixedInstants(morningGrimoire);
    await checkOffAt(
      owner,
      quest,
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

  // Issue #1296's first scenario.
  test("a check-off for yesterday counts as made yesterday: it undoes the damage, hits at its end and earns", async () => {
    const morningGrimoire = await morning();
    const { owner } = morningGrimoire;
    await fightingAtFixedInstants(morningGrimoire);
    const today = "2026-03-10";
    const before = await readActivity(owner.id, NOW);
    const { experience } = await readExperience(owner.id);

    await markFloss(morningGrimoire, addDays(today, -1), true);
    const activity = await readActivity(owner.id, NOW);

    expect(activity.health).toBe(
      before.health + GLUTTON.missedRecurring + HEALING,
    );
    expect((await readExperience(owner.id)).experience).toBe(
      experience + EVENT_KIND_WEIGHTS["checking-off"],
    );

    expect(activity.fight?.hitPointsLeft).toBe(GLUTTON.hitPoints - 2);
  });

  // Issue #1296's second scenario.
  test("a check-off for an earlier day takes back that day's damage, until it is unchecked", async () => {
    const morningGrimoire = await morning();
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
    const morningGrimoire = await morning();
    const { owner, quest } = morningGrimoire;
    await fightingAtFixedInstants(morningGrimoire);
    const member = await testUser();
    await addMember(owner, quest.id, member);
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
    const setup = await morning();
    const { owner, quest } = setup;
    await atFixedInstants(setup);
    const startedAt = new Date("2026-01-01T00:00:00Z");
    await getDb()
      .update(tasks)
      .set({ createdAt: startedAt, recurringSince: startedAt })
      .where(eq(tasks.questId, quest.id));
    await seedFight(owner, GLUTTON.id, startedAt);

    await markFloss(setup, "2026-03-09", true);
    const healed = await readActivity(owner.id, NOW);

    expect(healed.health).toBe(HEALING);
    expect(healed.fight).toBeUndefined();

    await markFloss(setup, "2026-03-09", false);

    expect((await readActivity(owner.id, NOW)).health).toBe(0);
  });

  test("a recurring check-off expires both health reads and Undo restores the original healing", async () => {
    const morningGrimoire = await morning();
    const { owner, quest, stretch, tasksPassage } = morningGrimoire;
    const member = await testUser();
    await addMember(owner, quest.id, member);
    await healthFromTwoDaysAgo(member);
    const yesterday = await testDatabaseTime(-1);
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

    const list = (await readPassages(owner.id, quest.id)).find(
      ({ id }) => id === tasksPassage,
    );
    requireTestCondition(list !== undefined, "Tasks scroll exists");

    expect((await readActivityNow(owner.id)).health).toBe(wounded);
    expect((await readActivityNow(member.id)).health).toBe(wounded);

    const laterMember = await testUser();
    await addMember(owner, quest.id, laterMember);
    await healthFromTwoDaysAgo(laterMember);
    await seedFight(laterMember, GNOME.id, yesterday);

    expect(
      (
        await writePassageContents(owner.id, quest.id, tasksPassage, {
          kind: "undo",
          version: list.version,
        })
      ).result,
    ).toBe("saved");
    expect((await readActivityNow(owner.id)).health).toBe(wounded + HEALING);
    expect((await readActivityNow(member.id)).health).toBe(wounded + HEALING);
    expect((await readActivityNow(laterMember.id)).health).toBe(wounded);
  });

  test("an account that no longer exists reads as a new one, at the instant asked for", async () => {
    const missing = parseUserId(crypto.randomUUID());
    requireTestCondition(missing !== undefined, "The id is not a UUID");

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

  test("a deleted quest does no damage", async () => {
    const { owner, quest } = await morning();

    await expect(
      changeFight(owner.id, { kind: "start", monster: GNOME.id }),
    ).resolves.toBe("saved");

    await changeGrimoireStatus(owner.id, quest.id, "deleted");
    const activity = await readActivityNow(owner.id);

    expect(activity.atStake).toStrictEqual([
      expect.objectContaining({ kind: "bite", health: -GNOME.bite }),
    ]);
    expect(activity.health).toBe(MAX_HEALTH);
  });
});
