import { describe, expect, test } from "vitest";
import {
  checkOffEvent,
  daily,
  HABITS,
  LIFE,
  SINCE,
  sampleActivity,
  sampleFight,
  sampleReplay,
} from "#tests/runners/vitest/shared/health-test-kit.ts";
import { sampleGrimoireId } from "#tests/runners/vitest/shared/id-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";
import type { GrimoireRef } from "@/domain/features/fights/fight.ts";

const SPANISH: GrimoireRef = {
  id: sampleGrimoireId("2a3b4c5d-6e7f-4a8b-9c0d-1e2f3a4b5c6d"),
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
    const before = sampleActivity({
      now: new Date("2026-11-28T14:59:59Z"),
      tasks,
    });
    const after = sampleActivity({
      now: new Date("2026-11-28T15:00:00Z"),
      tasks,
    });

    expect(after.health).toBe(before.health - GLUTTON.missedRecurring);
  });

  test("starts with full health", () => {
    const activity = sampleActivity();

    expect(activity.health).toBe(MAX_HEALTH);
  });

  test("damages each missed period at the midnight that ends it", () => {
    const activity = sampleActivity({
      tasks: [daily("Floss"), daily("Stretch")],
    });

    expect(activity.health).toBe(MAX_HEALTH - 2 * 2 * GLUTTON.missedRecurring);
  });

  test("does no damage for a period checked off before it ended", () => {
    const activity = sampleActivity({
      tasks: [
        daily("Floss", {
          checkOffDays: ["2026-11-26"],
        }),
      ],
    });

    expect(activity.health).toBe(MAX_HEALTH - GLUTTON.missedRecurring);
  });

  test("does no damage for periods that ended before the user watched the task", () => {
    const activity = sampleActivity({
      tasks: [
        daily("Floss", { watchedFrom: new Date("2026-11-27T10:00:00Z") }),
      ],
    });

    expect(activity.health).toBe(MAX_HEALTH - GLUTTON.missedRecurring);
  });

  test("leaves out events from before the user's health began", () => {
    const { entries } = sampleReplay({
      events: [checkOffEvent("Floss", "2026-11-25T08:00:00Z")],
    });

    expect(entries).toStrictEqual([]);
  });

  test("puts unchecked daily and weekly tasks at stake on Sunday night by grimoire", () => {
    const activity = sampleActivity({
      now: new Date("2026-11-29T15:00:00Z"),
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
        fightId: sampleFight(SINCE).id,
      },
      {
        kind: "missing",
        grimoire: SPANISH,
        tasks: [{ text: "Repaso", passage: HABITS }],
        health: -GLUTTON.missedRecurring,
        monster: GLUTTON,
        fightId: sampleFight(SINCE).id,
      },
    ]);
  });
});
