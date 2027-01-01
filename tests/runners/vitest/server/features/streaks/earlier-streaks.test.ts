import { describe, expect, test } from "vitest";
import { NOW } from "#tests/runners/vitest/server/shared/morning-test-kit.ts";
import {
  checkOffAt,
  taskIdentity,
} from "#tests/runners/vitest/server/shared/stored-check-off-test-kit.ts";
import { habitGoalOf, morningTasks } from "#tests/runners/vitest/server/shared/streak-test-kit.ts";

describe("the check-offs that a habit's table shows", () => {
  test.for([
    {
      cadence: "daily",
      days: ["2026-02-26", "2026-02-28", "2026-03-01", "2026-03-02", "2026-03-03", "2026-03-04"],
      dates: ["2026-03-04"],
      earlier: { before: "2026-03-04", length: 4 },
    },
    {
      cadence: "weekly",
      days: ["2025-12-28", "2026-01-11", "2026-02-18", "2026-02-25", "2026-03-04"],
      dates: ["2026-03-04"],
      earlier: { before: "2026-03-02", length: 2 },
    },
    {
      cadence: "monthly",
      days: ["2025-11-30", "2026-01-31", "2026-02-15", "2026-03-01"],
      dates: ["2026-03-01"],
      earlier: { before: "2026-03-01", length: 2 },
    },
    {
      cadence: "daily",
      days: ["2026-03-01", "2026-03-02"],
      dates: [],
      earlier: { before: "2026-03-04", length: 0 },
    },
  ] as const)(
    "a $cadence habit's days before the week it shows are counted, not listed",
    async ({ cadence, days, dates, earlier }) => {
      const { owner, goal, stretch } = await morningTasks(cadence);
      const moments = days.map((day) => ({
        at: new Date(`${day}T12:00:00Z`),
        timeZone: "UTC",
      }));
      await checkOffAt(owner, goal, taskIdentity(stretch), ...moments);

      const shown = await habitGoalOf(owner, goal, NOW);

      expect(shown?.habits).toStrictEqual([
        expect.objectContaining({
          days: dates.map((date) => ({ date, times: 1 })),
          earlier,
        }),
      ]);
    },
  );
});
