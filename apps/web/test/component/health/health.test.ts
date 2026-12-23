import { describe, expect, test } from "vitest";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { GrimoireRef } from "@/domain/features/fights/fight.ts";
import { GLUTTON } from "../../support/fights-test-kit.ts";
import {
  checkOff,
  daily,
  fixtureActivity,
  fixtureFight,
  fixtureReplay,
  HABITS,
  LIFE,
  SINCE,
} from "../../support/health-test-kit.ts";
import { grimoireIdFixture } from "../../support/id-fixtures.ts";

const SPANISH: GrimoireRef = {
  id: grimoireIdFixture("2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d"),
  name: "Learn Spanish",
};
// A daily task in another grimoire, whose owner's time zone the tests set.
const SPANISH_DAILY = daily("Conjugate", { grimoire: SPANISH });

describe("activity replay", () => {
  test("applies damage when each grimoire reaches midnight in its time zone", () => {
    const tasks = [
      daily("Floss"),
      { ...SPANISH_DAILY, timeZone: "Asia/Tokyo" },
    ];
    const before = fixtureActivity({
      now: new Date("2026-11-28T14:59:59Z"),
      tasks,
    });
    const after = fixtureActivity({
      now: new Date("2026-11-28T15:00:00Z"),
      tasks,
    });

    expect(after.health).toBe(before.health - GLUTTON.missedRecurring);
  });

  test("starts with full health", () => {
    const activity = fixtureActivity();

    expect(activity.health).toBe(MAX_HEALTH);
  });

  test("damages each missed period at the midnight that ends it", () => {
    const activity = fixtureActivity({
      tasks: [daily("Floss"), daily("Stretch")],
    });

    expect(activity.health).toBe(MAX_HEALTH - 2 * 2 * GLUTTON.missedRecurring);
  });

  test("does no damage for a period checked off before it ended", () => {
    const activity = fixtureActivity({
      tasks: [
        daily("Floss", {
          checkOffDays: ["2026-11-26"],
        }),
      ],
    });

    expect(activity.health).toBe(MAX_HEALTH - GLUTTON.missedRecurring);
  });

  test("does no damage for periods that ended before the user watched the task", () => {
    const activity = fixtureActivity({
      tasks: [
        daily("Floss", { watchedFrom: new Date("2026-11-27T10:00:00Z") }),
      ],
    });

    expect(activity.health).toBe(MAX_HEALTH - GLUTTON.missedRecurring);
  });

  test("leaves out events from before the user's health began", () => {
    const { entries } = fixtureReplay({
      events: [checkOff("Floss", "2026-11-25T08:00:00Z")],
    });

    expect(entries).toStrictEqual([]);
  });

  test("puts unchecked daily and weekly tasks at stake on Saturday night by grimoire", () => {
    const activity = fixtureActivity({
      tasks: [
        daily("Floss"),
        daily("Stretch", { done: true }),
        daily("Repaso", { grimoire: SPANISH }),
        daily("Water plants", { cadence: "weekly" }),
        daily("Pay rent", { cadence: "monthly" }),
      ],
    });

    expect(activity.atStake).toStrictEqual([
      {
        kind: "missing",
        grimoire: LIFE,
        tasks: [
          { text: "Floss", passage: HABITS },
          { text: "Water plants", passage: HABITS },
        ],
        health: -2 * GLUTTON.missedRecurring,
        monster: GLUTTON,
        fightId: fixtureFight(SINCE).id,
      },
      {
        kind: "missing",
        grimoire: SPANISH,
        tasks: [{ text: "Repaso", passage: HABITS }],
        health: -GLUTTON.missedRecurring,
        monster: GLUTTON,
        fightId: fixtureFight(SINCE).id,
      },
    ]);
  });
});
