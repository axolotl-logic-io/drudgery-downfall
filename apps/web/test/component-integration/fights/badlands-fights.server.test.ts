// Badlands fights through the real reads and writes.

import { describe, expect, test } from "vitest";
import { readBadlands } from "@/components/features/fights/badlands-reads.ts";
import type { BadlandsView } from "@/components/features/fights/badlands-view.ts";
import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { saveParagraph } from "@/server/db/features/essays/paragraph-writes.ts";
import { changeFight } from "@/server/db/features/fights/fight-writes.ts";
import { readActivityNow } from "@/server/db/features/health/health-reads.ts";
import { savePassage } from "@/server/db/features/passages/passage-writes.ts";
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
import { requireTestCondition } from "../../support/test-condition.ts";
import { checkOffAt } from "../../support/test-database/check-off-test-kit.ts";
import { testDatabaseTime } from "../../support/test-database/clock-test-kit.ts";
import { readActivity } from "../../support/test-database/experience-test-kit.ts";
import { seedFight } from "../../support/test-database/fight-test-kit.ts";
import {
  fightingAtFixedInstants,
  markFloss,
  morning,
} from "../health/health-morning-test-kit.ts";
import { doesWriteExpireRead } from "../test-database/read-cache-test-kit.ts";

const DAILY: Cadence = "daily";

describe("use_case_badlands_fight", () => {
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
