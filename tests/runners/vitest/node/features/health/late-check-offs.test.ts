import { describe, expect, test } from "vitest";
import {
  checkOffEvent,
  daily,
  SINCE,
  sampleActivity,
  sampleFight,
  sampleReplay,
  savedWords,
  weekly,
} from "#tests/runners/vitest/shared/health-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { MAX_HEALTH } from "@/data/features/health/health.ts";

const WORN = 60;
const WORN_AND_MISSED: number = WORN - GLUTTON.missedRecurring;

describe("late check-off replay", () => {
  test("does no damage for a period checked off after it ended, however long after", () => {
    const activity = sampleActivity({
      fights: [sampleFight(SINCE)],
      tasks: [
        daily("Floss", {
          checkOffDays: ["2026-11-26"],
        }),
        daily("Stretch", {
          checkOffDays: ["2026-11-27"],
        }),
      ],
      events: [
        checkOffEvent("Floss", "2026-11-28T09:00:00Z", "2026-11-26T12:00:00Z"),
        checkOffEvent("Stretch", "2026-11-28T09:05:00Z", "2026-11-27T12:00:00Z"),
      ],
    });

    expect(activity.health).toBe(MAX_HEALTH - 2 * GLUTTON.missedRecurring);
  });

  describe("a check-off made after its period ended", () => {
    const stretch = daily("Stretch", {
      createdAt: new Date("2026-11-27T08:00:00Z"),
    });
    const worn = daily("Floss", {
      watchedFrom: new Date("2026-11-18T00:00:00Z"),
    });
    const since = new Date("2026-11-18T00:00:00Z");
    const background = {
      since,
      fights: [sampleFight(since)],
      words: ["2026-11-20", "2026-11-22", "2026-11-24", "2026-11-26"].map((day) =>
        savedWords(1, `${day}T12:00:00Z`),
      ),
    };
    const lateStretch = checkOffEvent("Stretch", "2026-11-28T09:00:00Z", "2026-11-27T12:00:00Z");
    const missedYesterday = sampleActivity({
      ...background,
      tasks: [worn, stretch],
    });
    const checkedOff = sampleActivity({
      ...background,
      tasks: [worn, { ...stretch, checkOffDays: ["2026-11-27"] }],
      events: [lateStretch],
    });

    test("undoes its period's damage and hits the monster", () => {
      expect(missedYesterday.health).toBe(WORN_AND_MISSED);
      expect(checkedOff.health).toBe(WORN);
      expect(checkedOff.fight?.hitPointsLeft).toBe(GLUTTON.hitPoints - 2);
    });

    test("for a week sits at the end of that week, on its Sunday", () => {
      const { entries } = sampleReplay({
        since: new Date("2026-11-09T00:00:00Z"),
        tasks: [weekly(["2026-11-10"])],
        events: [
          {
            ...checkOffEvent("Water plants", "2026-11-18T09:00:00Z", "2026-11-10T12:00:00Z"),
            cadence: "weekly",
          },
        ],
      });

      expect(entries).toContainEqual(
        expect.objectContaining({
          kind: "checking-off",
          at: new Date("2026-11-15T23:59:59.999Z"),
        }),
      );
    });

    test("for a period that ended before the user's health began stays on the day it was made", () => {
      const { entries } = sampleReplay({
        events: [checkOffEvent("Floss", "2026-11-27T09:00:00Z", "2026-11-24T12:00:00Z")],
      });

      expect(entries).toContainEqual(
        expect.objectContaining({
          kind: "checking-off",
          at: new Date("2026-11-27T09:00:00Z"),
        }),
      );
    });
  });

  test("does no damage for a weekly task checked off for its week after the week ended", () => {
    const since = new Date("2026-11-09T00:00:00Z");
    const fights = [sampleFight(since)];
    const words = [savedWords(1, "2026-11-14T12:00:00Z")];
    const missedWeek = sampleActivity({
      since,
      fights,
      words,
      tasks: [weekly([])],
    });
    const caughtUp = sampleActivity({
      since,
      fights,
      words,
      tasks: [weekly(["2026-11-10"])],
    });

    expect(caughtUp.health - missedWeek.health).toBe(GLUTTON.missedRecurring);
  });
});
