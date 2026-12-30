import { describe, expect, test } from "vitest";
import { NOW } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import {
  historyOf,
  morningTasks,
} from "#tests/runners/vitest/server/shared/streak-test-kit.ts";

describe("the check-offs Home reads", () => {
  test.for([
    {
      cadence: "daily",
      days: [
        "2026-02-26",
        "2026-02-28",
        "2026-03-01",
        "2026-03-02",
        "2026-03-03",
        "2026-03-04",
        "2026-03-09",
      ],
      dates: ["2026-03-04", "2026-03-09"],
      earlierStreak: 4,
    },
    {
      cadence: "weekly",
      days: [
        "2025-12-28",
        "2026-01-11",
        "2026-01-18",
        "2026-01-25",
        "2026-01-26",
      ],
      dates: ["2026-01-26"],
      earlierStreak: 3,
    },
    {
      cadence: "monthly",
      days: ["2025-06-30", "2025-07-31", "2025-08-01", "2025-09-15"],
      dates: ["2025-09-01"],
      earlierStreak: 3,
    },
    {
      cadence: "daily",
      days: ["2026-03-01", "2026-03-02"],
      dates: [],
      earlierStreak: 0,
    },
  ] as const)(
    "a $cadence task's periods before the table are counted, not sent",
    async ({ cadence, days, dates, earlierStreak }) => {
      const { owner, grimoire, stretch } = await morningTasks(cadence);
      const moments = days.map((day) => ({
        at: new Date(`${day}T12:00:00Z`),
        timeZone: "UTC",
      }));
      await checkOffAt(owner, grimoire, taskIdentity(stretch), ...moments);

      const history = await historyOf(owner, grimoire, NOW);

      expect(history?.checkOffs).toStrictEqual([
        { number: stretch.taskNumber, dates, earlierStreak },
      ]);
    },
  );

  test("the history leaves out one-off tasks", async () => {
    const { owner, grimoire, water } = await morningTasks();
    await checkOffAt(owner, grimoire, taskIdentity(water), {
      at: NOW,
      timeZone: "UTC",
    });

    const history = await historyOf(owner, grimoire, NOW);

    expect(history?.checkOffs).toStrictEqual([]);
  });
});
