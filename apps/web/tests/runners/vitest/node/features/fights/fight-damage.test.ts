import { describe, expect, test } from "vitest";
import { fightView } from "@/components/features/fights/fight-view.ts";
import { HEALING, MAX_HEALTH } from "@/data/features/health/health.ts";
import {
  GLUTTON,
  GNOME,
  sampleMonster,
} from "../../../../../shared/fight-view-test-kit.ts";
import {
  checkOffEvent,
  daily,
  event,
  NOW,
  NOW_START,
  SINCE,
  sampleActivity,
  sampleFight,
  sampleReplay,
  savedWords,
} from "../../../shared/health-test-kit.ts";

const BANK = "Call the bank";
const SAMPLE_WORDS = 120;
const HEALTH_AFTER_ALL_ATTACKS = 88;
const HEALTH_AFTER_ONE_HEAL = 96;
const WORDS_TO_SLAY = 750;

describe("check-off damage replay", () => {
  test("a one-off check-off earns no healing against an immune monster", () => {
    const missed = 3;
    const damage = 4;
    const monster = sampleMonster("glutton");
    const activity = sampleActivity({
      fights: [{ ...sampleFight(SINCE), monster }],
      tasks: [
        daily("Floss", { checkOffDays: ["2026-11-26"] }),
        daily("Stretch"),
        daily(BANK, { cadence: undefined, done: true }),
      ],
      events: [
        checkOffEvent("Floss", "2026-11-26T10:00:00Z"),
        checkOffEvent("Stretch", "2026-11-28T07:42:00Z"),
        event("checking-off", "2026-11-28T09:00:00Z", { taskKey: BANK }),
      ],
    });

    expect(activity.health).toBe(
      MAX_HEALTH - missed * monster.missedRecurring + HEALING,
    );
    expect(activity.fight?.hitPointsLeft).toBe(monster.hitPoints - damage);
  });

  test("unchecking a recurring task takes back its hit and healing", () => {
    const tasks = [daily("Stretch")];
    const checked = sampleActivity({
      tasks,
      events: [checkOffEvent("Stretch", "2026-11-28T09:00:00Z")],
    });
    const unchecked = sampleActivity({ tasks });

    expect(checked.fight?.hitPointsLeft).toBe(GLUTTON.hitPoints - 2);
    expect(unchecked.fight?.hitPointsLeft).toBe(GLUTTON.hitPoints);
    expect(unchecked.health).toBe(checked.health - HEALING);
  });

  test("unchecking a one-off task that slew the monster reopens the fight", () => {
    const subjects = Array.from(
      { length: GNOME.hitPoints / 2 },
      (_, index) => `Errand ${index + 1}`,
    );
    const tasks = subjects.map((text) => daily(text, { cadence: undefined }));
    const checkOffs = subjects.map((subject, index) =>
      event(
        "checking-off",
        new Date(NOW.getTime() - subjects.length + index).toISOString(),
        { taskKey: subject },
      ),
    );
    const slain = sampleActivity({
      tasks,
      events: checkOffs,
      fights: [{ ...sampleFight(NOW_START), monster: GNOME }],
    });
    const { activity: restored, entries } = sampleReplay({
      tasks,
      events: checkOffs.slice(0, -1),
      fights: [{ ...sampleFight(NOW_START), monster: GNOME }],
    });

    expect(slain.fightResult).toMatchObject({
      monster: GNOME,
      outcome: "slaying",
      experience: GNOME.hitPoints,
      health: 0,
    });
    expect(slain.fight).toBeUndefined();
    expect(restored.fightResult).toBeUndefined();
    expect(restored.fight?.hitPointsLeft).toBe(2);
    expect(entries).not.toContainEqual(
      expect.objectContaining({ kind: "slaying" }),
    );

    const card = fightView(restored);

    expect(card.result).toBeUndefined();
    expect(restored.bestiary.total).toBe(0);
    expect(restored.experience.slayingExperience).toBe(0);
  });

  test("a one-off check-off before the fight cannot hit", () => {
    const { activity, entries } = sampleReplay({
      tasks: [daily(BANK, { cadence: undefined, done: true })],
      fights: [sampleFight(new Date("2026-11-28T10:00:00Z"))],
      events: [
        event("checking-off", "2026-11-28T09:00:00Z", { taskKey: BANK }),
      ],
    });

    expect(activity.fight?.hitPointsLeft).toBe(GLUTTON.hitPoints);
    expect(entries).toContainEqual(
      expect.objectContaining({ kind: "checking-off", hits: [] }),
    );
  });

  test("an open one-off task costs no health through midnight", () => {
    const activity = sampleActivity({
      tasks: [daily(BANK, { cadence: undefined })],
    });

    expect(activity.fight?.hitPointsLeft).toBe(GLUTTON.hitPoints);
    expect(activity.health).toBe(MAX_HEALTH);
    expect(activity.atStake).toStrictEqual([]);
  });
});

describe("stat sheet replay", () => {
  test.for([
    { monster: sampleMonster("troglodyte"), written: 0, lost: 7 },
    { monster: sampleMonster("troglodyte"), written: 299, lost: 2 },
    { monster: sampleMonster("troglodyte"), written: 300, lost: 1 },
    { monster: sampleMonster("troglodyte"), written: 350, lost: 0 },
    { monster: sampleMonster("daemon"), written: 0, lost: 14 },
  ])(
    "$monster.name takes $lost health after $written words",
    ({ monster, written, lost }) => {
      const activity = sampleActivity({
        fights: [{ ...sampleFight(new Date("2026-11-27T14:00:00Z")), monster }],
        words: [savedWords(written, "2026-11-27T15:00:00Z")],
      });

      expect(activity.health).toBe(MAX_HEALTH - lost);
    },
  );

  test.for([
    { monster: sampleMonster("troglodyte"), damage: 2.4 },
    { monster: sampleMonster("gnome"), damage: 0 },
    { monster: GLUTTON, damage: 0 },
  ])(
    "$monster.name takes $damage hit points from 120 words",
    ({ monster, damage }) => {
      const activity = sampleActivity({
        fights: [{ ...sampleFight(NOW_START), monster }],
        words: [savedWords(SAMPLE_WORDS, "2026-11-28T10:00:00Z")],
      });

      expect(activity.fight?.hitPointsLeft).toBe(monster.hitPoints - damage);
    },
  );

  test.for([
    { bite: 4, health: HEALTH_AFTER_ALL_ATTACKS, outcome: undefined },
    { bite: MAX_HEALTH, health: 0, outcome: "defeated" },
  ])(
    "applies simultaneous midnight attacks when the bite costs $bite health",
    ({ bite, health, outcome }) => {
      const monster = {
        ...sampleMonster("troglodyte"),
        bite,
        missedRecurring: 3,
      };
      const startedAt = new Date("2026-11-27T14:00:00Z");
      const activity = sampleActivity({
        tasks: [daily("Stretch")],
        fights: [{ ...sampleFight(startedAt), monster }],
        words: [savedWords(SAMPLE_WORDS, "2026-11-27T15:00:00Z")],
      });

      expect(activity.health).toBe(health);
      expect(activity.fightResult?.outcome).toBe(outcome);
    },
  );

  test("a one-off check-off hits a biting monster without healing", () => {
    const monster = GNOME;
    const startedAt = new Date("2026-11-27T14:00:00Z");
    const activity = sampleActivity({
      tasks: [daily(BANK, { cadence: undefined })],
      events: [
        event("checking-off", "2026-11-28T08:00:00Z", { taskKey: BANK }),
      ],
      fights: [{ ...sampleFight(startedAt), monster }],
    });

    expect(activity.health).toBe(MAX_HEALTH - monster.bite);
    expect(activity.fight).toMatchObject({
      hitPointsLeft: 4,
      checkOffsToday: 1,
      healingToday: 0,
    });
    expect(activity.atStake).toMatchObject([
      { kind: "bite", health: -GNOME.bite },
    ]);
  });

  test("a recurring check-off heals while an immune monster takes no damage", () => {
    const monster = sampleMonster("troglodyte");
    const startedAt = new Date("2026-11-27T14:00:00Z");
    const activity = sampleActivity({
      tasks: [daily("Stretch")],
      events: [checkOffEvent("Stretch", "2026-11-28T08:00:00Z")],
      fights: [{ ...sampleFight(startedAt), monster }],
    });

    expect(activity.health).toBe(HEALTH_AFTER_ONE_HEAL);
    expect(activity.fight?.hitPointsLeft).toBe(monster.hitPoints);
  });

  test("a word save that reaches the monster's hit points replays its slaying after closure", () => {
    const monster = sampleMonster("troglodyte");
    const closedAt = new Date("2026-11-28T13:00:00Z");
    const activity = sampleActivity({
      fights: [{ ...sampleFight(NOW_START), monster, closedAt }],
      words: [savedWords(WORDS_TO_SLAY, "2026-11-28T10:00:00Z")],
    });

    expect(activity.fight).toBeUndefined();
    expect(activity.experience.slayingExperience).toBe(monster.hitPoints);
  });
});
