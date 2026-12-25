import { describe, expect, test } from "vitest";
import {
  checkOffEvent,
  daily,
  SINCE,
  sampleActivity,
  sampleFight,
  sampleReplay,
} from "#tests/runners/vitest/shared/health-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";

describe("activity replay", () => {
  test("applies damage when each grimoire reaches midnight in its time zone", () => {
    const tasks = [
      daily("Floss"),
      daily("Conjugate", { timeZone: "Asia/Tokyo" }),
    ];
    const fights = [sampleFight(SINCE)];
    const before = sampleActivity({
      now: new Date("2026-11-28T14:59:59Z"),
      fights,
      tasks,
    });
    const after = sampleActivity({
      now: new Date("2026-11-28T15:00:00Z"),
      fights,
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
      fights: [sampleFight(SINCE)],
      tasks: [daily("Floss"), daily("Stretch")],
    });

    expect(activity.health).toBe(MAX_HEALTH - 2 * 2 * GLUTTON.missedRecurring);
  });

  test("does no damage for a period checked off before it ended", () => {
    const activity = sampleActivity({
      fights: [sampleFight(SINCE)],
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
      fights: [sampleFight(SINCE)],
      tasks: [
        daily("Floss", { watchedFrom: new Date("2026-11-27T10:00:00Z") }),
      ],
    });

    expect(activity.health).toBe(MAX_HEALTH - GLUTTON.missedRecurring);
  });

  test("does no damage for periods that ended before the task first repeated", () => {
    const activity = sampleActivity({
      fights: [sampleFight(SINCE)],
      tasks: [
        daily("Floss", { recurringSince: new Date("2026-11-27T10:00:00Z") }),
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
});
