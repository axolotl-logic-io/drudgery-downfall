import { describe, expect, test } from "vitest";
import {
  daily,
  event,
  NOW_START,
  ownHit,
  SINCE,
  sampleActivity,
  sampleFight,
  sampleReplay,
  savedWords,
} from "#tests/runners/vitest/shared/health-test-kit.ts";
import { GLUTTON, GNOME, sampleMonster, TROGLODYTE } from "#tests/shared/fight-view-test-kit.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import { checkOffDamage, wordDamage } from "@/rules/features/fights/monsters.ts";

const BANK = "Call the bank";
const SAMPLE_WORDS = 120;
const HEALTH_AFTER_ALL_ATTACKS = 88;
const STARTED_AT = new Date("2026-11-27T14:00:00Z");
/** Another fighter who is in the fight from its start. */
const COMPANION = { joinedAt: SINCE, leftAt: null };

describe("damage to a monster", () => {
  test.for([
    { monster: GNOME, oneOff: 2, recurring: 2, words: 0 },
    { monster: GLUTTON, oneOff: 0, recurring: 2, words: 0 },
    { monster: TROGLODYTE, oneOff: 0, recurring: 0, words: 2.4 },
  ])("depends on what hurts $monster.name", ({ monster, oneOff, recurring, words }) => {
    expect(checkOffDamage(monster, undefined)).toBe(oneOff);
    expect(checkOffDamage(monster, "daily")).toBe(recurring);
    expect(wordDamage(monster, SAMPLE_WORDS)).toBeCloseTo(words);
  });

  test("slays it once the hits add up to its hit points", () => {
    const hits = Array.from({ length: GNOME.hitPoints / 2 }, (_, index) =>
      ownHit(new Date(NOW_START.getTime() + index).toISOString(), 2),
    );
    const slain = sampleActivity({
      skirmishes: [sampleFight(NOW_START, { monster: GNOME, hits })],
    });
    const spared = sampleActivity({
      skirmishes: [sampleFight(NOW_START, { monster: GNOME, hits: hits.slice(0, -1) })],
    });

    expect(slain.skirmish).toMatchObject({
      monster: GNOME,
      isFighting: false,
      hitPointsLeft: 0,
      result: { outcome: "slaying", experience: GNOME.prize.experience, health: 0 },
    });
    expect(slain.experience.experience).toBe(GNOME.prize.experience);
    expect(spared.skirmish).toMatchObject({
      isFighting: true,
      hitPointsLeft: 2,
      result: undefined,
    });
    expect(spared.experience.counts.slaying).toBe(0);
  });

  test("leaves hits after its death out of the saved result", () => {
    const hits = Array.from({ length: GNOME.hitPoints / 2 + 1 }, (_, index) =>
      ownHit(new Date(NOW_START.getTime() + index).toISOString(), 2),
    );
    const { results } = sampleReplay({
      skirmishes: [sampleFight(NOW_START, { monster: GNOME, hits })],
    });

    expect([...results.values()]).toStrictEqual([
      expect.objectContaining({ outcome: "slaying", damage: GNOME.hitPoints }),
    ]);
  });

  test("counts the hits of every fighter", () => {
    const { skirmish } = sampleActivity({
      skirmishes: [
        sampleFight(SINCE, {
          companions: [COMPANION],
          hits: [
            ownHit("2026-11-26T09:00:00Z", 2),
            { ...ownHit("2026-11-26T10:00:00Z", 2), isOwn: false },
          ],
        }),
      ],
    });

    expect(skirmish?.hitPointsLeft).toBe(GLUTTON.hitPoints - 2 * 2);
  });
});

describe("a correspondence monster's midnight attacks", () => {
  test("cost no health for an open one-off task", () => {
    const activity = sampleActivity({
      skirmishes: [sampleFight(SINCE)],
      tasks: [daily(BANK, { cadence: undefined })],
    });

    expect(activity.health).toBe(MAX_HEALTH);
  });

  test.for([
    { monster: TROGLODYTE, written: 0, lost: 7 },
    { monster: TROGLODYTE, written: 299, lost: 2 },
    { monster: TROGLODYTE, written: 300, lost: 1 },
    { monster: TROGLODYTE, written: 350, lost: 0 },
    { monster: sampleMonster("daemon"), written: 0, lost: 14 },
    { monster: GNOME, written: 0, lost: GNOME.bite },
  ])("$monster.name takes $lost health after $written words", ({ monster, written, lost }) => {
    const activity = sampleActivity({
      skirmishes: [sampleFight(STARTED_AT, { monster })],
      words: [savedWords(written, "2026-11-27T15:00:00Z")],
    });

    expect(activity.health).toBe(MAX_HEALTH - lost);
  });

  test.for([
    { bite: 4, health: HEALTH_AFTER_ALL_ATTACKS, outcome: undefined },
    { bite: MAX_HEALTH, health: 0, outcome: "defeated" },
  ])("land together when the bite costs $bite health", ({ bite, health, outcome }) => {
    const activity = sampleActivity({
      tasks: [daily("Stretch")],
      skirmishes: [
        sampleFight(STARTED_AT, { monster: { ...TROGLODYTE, bite, missedRecurring: 3 } }),
      ],
      words: [savedWords(SAMPLE_WORDS, "2026-11-27T15:00:00Z")],
    });

    expect(activity.health).toBe(health);
    expect(activity.skirmish?.result?.outcome).toBe(outcome);
  });

  test("don't end a fight that someone else is still in", () => {
    const { health, skirmish } = sampleActivity({
      skirmishes: [
        sampleFight(STARTED_AT, {
          monster: { ...GNOME, bite: MAX_HEALTH },
          companions: [COMPANION],
        }),
      ],
    });

    expect(health).toBe(0);
    expect(skirmish?.isFighting).toBe(true);
  });

  test("stop once the user leaves the fight", () => {
    const [stay] = sampleFight(STARTED_AT).stays;
    const leftAt = new Date("2026-11-27T20:00:00Z");
    const { health, skirmish } = sampleActivity({
      skirmishes: [
        sampleFight(STARTED_AT, {
          monster: GNOME,
          companions: [COMPANION],
          stays: stay === undefined ? [] : [{ ...stay, leftAt }],
        }),
      ],
    });

    expect(health).toBe(MAX_HEALTH);
    expect(skirmish?.result).toMatchObject({ outcome: "fled", endedAt: leftAt });
  });
});

describe("a live monster", () => {
  const timer = { workMinutes: 50, breakMinutes: 10 };

  test("attacks after each break, and never at midnight", () => {
    const startedAt = new Date("2026-11-27T22:30:00Z");
    const breaks = 2;
    const { activity, entries } = sampleReplay({
      now: new Date(startedAt.getTime() + breaks * 60 * 60_000),
      tasks: [daily("Stretch")],
      skirmishes: [sampleFight(startedAt, { timer, hits: [ownHit("2026-11-27T22:45:00Z", 2)] })],
    });

    expect(activity.health).toBe(MAX_HEALTH - breaks * GLUTTON.attack);
    expect(new Set(entries.map(({ kind }) => kind))).toStrictEqual(new Set(["skirmish-attack"]));
  });
});

test("a one-off check-off adds experience with no fight to hit in", () => {
  const { entries } = sampleReplay({
    tasks: [daily(BANK, { cadence: undefined, done: true })],
    events: [event("checking-off", "2026-11-28T09:00:00Z", { taskKey: BANK })],
  });

  expect(entries).toContainEqual(expect.objectContaining({ kind: "checking-off", health: 0 }));
});
