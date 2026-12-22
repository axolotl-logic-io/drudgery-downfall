// Health and Badlands fight replay through the real reads and writes.

import { eq } from "drizzle-orm";
import { describe, expect, test } from "vitest";
import { readBadlands } from "@/components/features/fights/badlands-reads.ts";
import type { BadlandsView } from "@/components/features/fights/badlands-view.ts";
import { EVENT_KIND_WEIGHTS } from "@/data/experience.ts";
import { HEALING, MAX_HEALTH } from "@/data/health.ts";
import type { User } from "@/domain/accounts/user.ts";
import type { Grimoire } from "@/domain/grimoires/grimoire.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import type { Task } from "@/domain/passages/task.ts";
import type { Cadence } from "@/domain/streaks/streaks.ts";
import { saveParagraph } from "@/server/db/features/essays/essay-writes.ts";
import { readExperience } from "@/server/db/features/experience/experience-reads.ts";
import { changeFight } from "@/server/db/features/fights/fight-writes.ts";
import { changeGrimoireStatus } from "@/server/db/features/grimoires/grimoire-writes.ts";
import {
  readActivity,
  readActivityNow,
} from "@/server/db/features/health/health-reads.ts";
import { readPassages } from "@/server/db/features/passages/passage-reads.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
import { writePassageContents } from "@/server/db/features/passages/task-writes.ts";
import { markTaskPeriod } from "@/server/db/features/streaks/streak-writes.ts";
import { getDb } from "@/server/db/shared/client.ts";
import { grimoireMembers } from "@/server/db/tables/grimoire-members.ts";
import { tasks } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";
import {
  addDays,
  localDate,
  startOfDate,
} from "@/shared/rules/streaks/streaks.ts";
import {
  fixtureMonster,
  GLUTTON,
  GNOME,
} from "../../support/fights-test-kit.ts";
import { addMember } from "../../support/grimoires/grimoire-members-test-kit.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import { checkOffAt } from "../../support/test-database/check-off-test-kit.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { testData } from "../../support/test-database/data-test-kit.ts";
import { seedFight } from "../../support/test-database/fight-test-kit.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";

const DAILY: Cadence = "daily";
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

// When the fixed-instant tests below read: noon UTC on Tuesday 10 March
// 2026, with the owner's health begun at the start of the 8th and their
// tasks added weeks before, so two midnights have passed with both missed.
const NOW = new Date("2026-03-10T12:00:00Z");
const HEALTH_SINCE = new Date("2026-03-08T00:00:00Z");
const ADDED = new Date("2026-02-18T00:00:00Z");
const CHECK_OFF_DAMAGE = 2;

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
  if (marked !== "saved") {
    throw new Error(`Floss was not marked for ${day}`);
  }
}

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

  test("starting, fleeing and undoing a fight expire the Badlands fight read", async () => {
    const { owner } = await morning();
    function read(): Promise<BadlandsView> {
      return readBadlands(owner.id);
    }

    await expect(
      changeFight(owner.id, { kind: "start", monster: GLUTTON.id }),
    ).resolves.toBe("unavailable");

    await expect(
      doesWriteExpireRead(read, () =>
        changeFight(owner.id, { kind: "start", monster: GNOME.id }),
      ),
    ).resolves.toBe(true);

    const { fight } = await read();
    requireTestCondition(fight !== undefined, "The fight did not start");

    await expect(
      doesWriteExpireRead(read, () =>
        changeFight(owner.id, { kind: "flee", fight: fight.id }),
      ),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(read, () =>
        changeFight(owner.id, { kind: "undo-flee", fight: fight.id }),
      ),
    ).resolves.toBe(true);
  });

  test("a fight can start after fleeing the last one", async () => {
    const { owner } = await morning();

    await expect(
      changeFight(owner.id, { kind: "start", monster: GNOME.id }),
    ).resolves.toBe("saved");

    const fled = (await readActivityNow(owner.id)).fight;
    requireTestCondition(fled !== undefined, "The first fight did not start");

    await expect(
      changeFight(owner.id, { kind: "flee", fight: fled.id }),
    ).resolves.toBe("saved");

    await expect(
      changeFight(owner.id, { kind: "start", monster: GNOME.id }),
    ).resolves.toBe("saved");

    const started = (await readActivityNow(owner.id)).fight;

    expect(started?.id).toBeDefined();
    expect(started?.id).not.toBe(fled.id);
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

  test("concurrent starts only allow one Badlands fight", async () => {
    const { owner } = await morning();
    const started = await Promise.all([
      changeFight(owner.id, { kind: "start", monster: GNOME.id }),
      changeFight(owner.id, { kind: "start", monster: GNOME.id }),
    ]);

    expect(new Set(started)).toStrictEqual(new Set(["saved", "unavailable"]));
    expect((await readActivityNow(owner.id)).fight).toBeDefined();
  });

  test("an uncheck removes an earlier slaying without reopening its slot", async () => {
    const morningGrimoire = await morning();
    const { owner, quest, floss } = morningGrimoire;
    await fightingAtFixedInstants(morningGrimoire);
    const moments = Array.from(
      { length: Math.ceil(GLUTTON.hitPoints / 2) },
      (_, index) => ({
        at: new Date(`${addDays("2026-03-08", index)}T12:00:00Z`),
        timeZone: "UTC",
        cadence: DAILY,
      }),
    );
    await checkOffAt(
      owner,
      quest,
      { id: floss.id, number: floss.taskNumber ?? 0 },
      ...moments,
    );
    const slain = await readActivityNow(owner.id);

    expect(slain.fightResult?.outcome).toBe("slaying");
    expect(slain.experience.slayingExperience).toBe(GLUTTON.hitPoints);
    await expect(
      changeFight(owner.id, {
        kind: "start",
        monster: GNOME.id,
      }),
    ).resolves.toBe("saved");

    await markFloss(morningGrimoire, "2026-03-08", false);
    const { fight, experience, health } = await readActivityNow(owner.id);

    expect(fight?.monster.id).toBe(GNOME.id);
    expect(experience.slayingExperience).toBe(0);
    expect(experience.experience).toBe(
      slain.experience.experience -
        EVENT_KIND_WEIGHTS["checking-off"] -
        GLUTTON.hitPoints,
    );
    expect(health).toBeLessThan(slain.health);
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

describe("word damage in the Badlands", () => {
  test("counts only words that raise the quest day's high", async () => {
    const { owner, quest } = await morning();
    const monster = fixtureMonster("troglodyte");
    const essay = await savePassage(owner.id, quest.id, {
      type: "essay",
      name: "Chapter 2",
    });
    requireTestCondition(
      typeof essay === "object" && "id" in essay,
      "The essay did not save",
    );
    const address = { questId: quest.id, essayId: essay.id };
    const midnight = startOfDate(
      localDate(await testDatabaseTime(), "UTC"),
      "UTC",
    );
    const hourMs = 3_600_000;
    const firstSaveHour = 9;
    const cutHour = 10;
    const rewriteHour = 11;
    const readHour = 12;
    await seedFight(owner, monster.id, midnight);

    const initialWords = 120;
    const high = 200;
    const first = await saveParagraph(
      owner.id,
      address,
      { text: "draft ".repeat(initialWords).trim() },
      new Date(midnight.getTime() + firstSaveHour * hourMs),
    );
    requireTestCondition(
      first.kind === "saved" && first.current !== undefined,
      "The paragraph did not save",
    );
    const { id, version } = first.current;
    const cut = await saveParagraph(
      owner.id,
      address,
      { id, version, text: "draft" },
      new Date(midnight.getTime() + cutHour * hourMs),
    );
    requireTestCondition(
      cut.kind === "saved" && cut.current !== undefined,
      "The cut did not save",
    );
    const rewrite = await saveParagraph(
      owner.id,
      address,
      { id, version: cut.current.version, text: "draft ".repeat(high).trim() },
      new Date(midnight.getTime() + rewriteHour * hourMs),
    );

    expect(rewrite.kind).toBe("saved");

    const { fight } = await readActivity(
      owner.id,
      new Date(midnight.getTime() + readHour * hourMs),
    );
    const remainingHitPoints = 11;

    expect(fight?.hitPointsLeft).toBe(remainingHitPoints);
  });
});
