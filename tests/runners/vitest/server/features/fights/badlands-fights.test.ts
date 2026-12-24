// Badlands fights through the real reads and writes.

import { describe, expect, test } from "vitest";
import { testEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { readActivity } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  atFixedInstants,
  fightingAtFixedInstants,
  markFloss,
  missedMorning,
} from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { checkOffAt } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import {
  GLUTTON,
  GNOME,
  sampleMonster,
} from "#tests/shared/fight-view-test-kit.ts";
import { seedFight } from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { readBadlands } from "@/components/features/fights/badlands-reads.ts";
import type { BadlandsView } from "@/components/features/fights/badlands-view.ts";
import { MS_PER_HOUR } from "@/constants/shared/time.ts";
import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { changeFight } from "@/server/features/fights/fight-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { addDays, startOfDate } from "@/util/shared/local-date.ts";

const DAILY: Cadence = "daily";

describe("a fight in the Badlands", () => {
  test("starting, fleeing and undoing a fight expire the Badlands fight read", async () => {
    const { owner } = await missedMorning();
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

  test("an uncheck removes an earlier slaying without reopening its slot", async () => {
    const morningGrimoire = await missedMorning();
    const { owner, grimoire, floss } = morningGrimoire;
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
      grimoire,
      { id: floss.id, number: floss.taskNumber ?? 0 },
      ...moments,
    );
    const slain = await readActivityNow(owner.id);

    expect(slain.fightResult?.outcome).toBe("slaying");
    expect(slain.experience.counts.slaying).toBe(1);
    await expect(
      changeFight(owner.id, {
        kind: "start",
        monster: GNOME.id,
      }),
    ).resolves.toBe("saved");

    await markFloss(morningGrimoire, "2026-03-08", false);
    const { fight, experience, health } = await readActivityNow(owner.id);

    expect(fight?.monster.id).toBe(GNOME.id);
    expect(experience.counts.slaying).toBe(0);
    expect(experience.experience).toBe(
      slain.experience.experience -
        EVENT_KIND_WEIGHTS["checking-off"] -
        GLUTTON.hitPoints,
    );
    expect(health).toBeLessThan(slain.health);
  });
});

describe("word damage in the Badlands", () => {
  test("counts only words that raise the grimoire day's high", async () => {
    const setup = await missedMorning();
    const { owner, grimoire } = setup;
    await atFixedInstants(setup);
    const monster = sampleMonster("troglodyte");
    const address = await testEssay(owner.id, grimoire.id, "Chapter 2");
    const midnight = startOfDate("2026-03-10", "UTC");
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
      new Date(midnight.getTime() + firstSaveHour * MS_PER_HOUR),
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
      new Date(midnight.getTime() + cutHour * MS_PER_HOUR),
    );
    requireTestCondition(
      cut.kind === "saved" && cut.current !== undefined,
      "The cut did not save",
    );
    const rewrite = await saveParagraph(
      owner.id,
      address,
      { id, version: cut.current.version, text: "draft ".repeat(high).trim() },
      new Date(midnight.getTime() + rewriteHour * MS_PER_HOUR),
    );

    expect(rewrite.kind).toBe("saved");

    const { fight } = await readActivity(
      owner.id,
      new Date(midnight.getTime() + readHour * MS_PER_HOUR),
    );
    const remainingHitPoints = 11;

    expect(fight?.hitPointsLeft).toBe(remainingHitPoints);
  });
});
