import { describe, expect, test } from "vitest";
import {
  checkOffEvent,
  daily,
  SINCE,
  sampleActivity,
  sampleFight,
  sampleReplay,
  weekly,
} from "#tests/runners/vitest/shared/health-test-kit.ts";
import { GLUTTON } from "#tests/shared/fight-view-test-kit.ts";
import { HEALING, MAX_HEALTH } from "@/data/features/health/health.ts";

// Issue #1296's Background: health before and after yesterday's damage.
const WORN = 60;
const WORN_AND_MISSED: number = WORN - GLUTTON.missedRecurring;

describe("late check-off replay", () => {
  // The check-offs below are made today; each counts for an earlier day.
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
        checkOffEvent(
          "Stretch",
          "2026-11-28T09:05:00Z",
          "2026-11-27T12:00:00Z",
        ),
      ],
    });

    expect(activity.health).toBe(
      MAX_HEALTH - 2 * GLUTTON.missedRecurring + 2 * HEALING,
    );
  });

  // The Background of issue #1296: a daily task, Stretch, added on the 27th
  // and missed that day, and a user worn down to 60 by other damage.
  describe("a check-off made after its period ended", () => {
    const stretch = daily("Stretch", {
      createdAt: new Date("2026-11-27T08:00:00Z"),
    });
    // Ten periods of an older task, missed on the 18th to the 27th, cost 40 health.
    const worn = daily("Floss", {
      watchedFrom: new Date("2026-11-18T00:00:00Z"),
    });
    const since = new Date("2026-11-18T00:00:00Z");
    const background = { since, fights: [sampleFight(since)] };
    const lateStretch = checkOffEvent(
      "Stretch",
      "2026-11-28T09:00:00Z",
      "2026-11-27T12:00:00Z",
    );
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
      expect(checkedOff.health).toBe(WORN + HEALING);
      expect(checkedOff.fight?.hitPointsLeft).toBe(GLUTTON.hitPoints - 2);
    });

    test("for a week sits at the end of that week, on its Sunday", () => {
      const { entries } = sampleReplay({
        since: new Date("2026-11-09T00:00:00Z"),
        tasks: [weekly(["2026-11-10"])],
        events: [
          {
            ...checkOffEvent(
              "Water plants",
              "2026-11-18T09:00:00Z",
              "2026-11-10T12:00:00Z",
            ),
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
        events: [
          checkOffEvent(
            "Floss",
            "2026-11-27T09:00:00Z",
            "2026-11-24T12:00:00Z",
          ),
        ],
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
    const missedWeek = sampleActivity({
      since,
      fights,
      tasks: [weekly([])],
    });
    const caughtUp = sampleActivity({
      since,
      fights,
      tasks: [weekly(["2026-11-10"])],
    });

    expect(caughtUp.health - missedWeek.health).toBe(GLUTTON.missedRecurring);
  });
});
