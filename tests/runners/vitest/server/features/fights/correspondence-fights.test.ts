import { describe, expect, test } from "vitest";
import { testEssay } from "#tests/runners/vitest/server/shared/essay-test-kit.ts";
import { readActivity } from "#tests/runners/vitest/server/shared/experience-test-kit.ts";
import {
  fixedMorning,
  gluttonMorning,
  markFloss,
  missedMorning,
} from "#tests/runners/vitest/server/shared/health-morning-test-kit.ts";
import { doesWriteExpireRead } from "#tests/runners/vitest/server/shared/read-cache-test-kit.ts";
import { checkOffAt } from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { GLUTTON, GNOME, sampleMonster } from "#tests/shared/fight-view-test-kit.ts";
import {
  seedFight,
  startedFight,
  startFight,
} from "#tests/shared/test-database/stored-fight-test-kit.ts";
import { EVENT_KIND_WEIGHTS } from "@/data/features/experience/experience.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { readActivityNow } from "@/server/features/health/health-reads.ts";
import { changeSkirmish } from "@/server/features/skirmishes/skirmish-writes.ts";
import { MS_PER_HOUR } from "@/shared/constants/time.ts";
import { addDays, startOfDate } from "@/shared/local-date.ts";

const DAILY: Cadence = "daily";

describe("a correspondence fight", () => {
  test("starting, fleeing and undoing a fight expire the activity read", async () => {
    const { owner } = await missedMorning();
    function read(): Promise<Activity> {
      return readActivityNow(owner.id);
    }

    await expect(startFight(owner.id, GLUTTON.id)).resolves.toStrictEqual({ kind: "unavailable" });

    await expect(doesWriteExpireRead(read, () => startFight(owner.id, GNOME.id))).resolves.toBe(
      true,
    );

    const { skirmish } = await read();
    requireTestCondition(skirmish !== undefined, "The fight did not start");

    await expect(
      doesWriteExpireRead(read, () =>
        changeSkirmish(owner.id, { kind: "flee", skirmish: skirmish.id }),
      ),
    ).resolves.toBe(true);
    await expect(
      doesWriteExpireRead(read, () =>
        changeSkirmish(owner.id, { kind: "undo-flee", skirmish: skirmish.id }),
      ),
    ).resolves.toBe(true);
  });

  test("an uncheck leaves an earlier slaying as it was", async () => {
    const morningGrimoire = await gluttonMorning();
    const { owner, grimoire, floss } = morningGrimoire;
    const moments = Array.from({ length: Math.ceil(GLUTTON.hitPoints / 2) }, (_, index) => ({
      at: new Date(`${addDays("2026-03-08", index)}T12:00:00Z`),
      timeZone: "UTC",
      cadence: DAILY,
    }));
    await checkOffAt(owner, grimoire, { id: floss.id, number: floss.taskNumber ?? 0 }, ...moments);
    const slain = await readActivityNow(owner.id);

    expect(slain.skirmish?.result?.outcome).toBe("slaying");
    expect(slain.experience.counts.slaying).toBe(1);
    await startedFight(owner.id, GNOME.id);

    await markFloss(morningGrimoire, "2026-03-08", false);
    const { skirmish, experience, health } = await readActivityNow(owner.id);

    expect(skirmish?.monster.id).toBe(GNOME.id);
    expect(experience.counts.slaying).toBe(1);
    expect(experience.experience).toBe(
      slain.experience.experience - EVENT_KIND_WEIGHTS["checking-off"],
    );
    expect(health).toBe(slain.health);
  });
});

describe("word damage in a correspondence fight", () => {
  test("counts only words that raise the grimoire day's high", async () => {
    const { owner, grimoire } = await fixedMorning();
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
      { place: { kind: "end" }, text: "draft ".repeat(initialWords).trim() },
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
    requireTestCondition(cut.kind === "saved" && cut.current !== undefined, "The cut did not save");
    const rewrite = await saveParagraph(
      owner.id,
      address,
      { id, version: cut.current.version, text: "draft ".repeat(high).trim() },
      new Date(midnight.getTime() + rewriteHour * MS_PER_HOUR),
    );

    expect(rewrite.kind).toBe("saved");

    const { skirmish } = await readActivity(
      owner.id,
      new Date(midnight.getTime() + readHour * MS_PER_HOUR),
    );
    const remainingHitPoints = 11;

    expect(skirmish?.hitPointsLeft).toBe(remainingHitPoints);
  });
});
