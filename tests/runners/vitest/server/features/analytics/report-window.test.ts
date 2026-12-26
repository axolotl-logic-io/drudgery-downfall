import { describe, expect, test } from "vitest";
import { reportStart } from "@/server/features/analytics/report-window.ts";

const NOW = new Date("2026-06-10T12:00:00Z");

describe(reportStart, () => {
  test.each([
    [undefined, undefined, "2026-06-03"],
    ["0d", undefined, "2026-06-10"],
    ["2026-05-20", undefined, "2026-05-20"],
    ["2026-05-20", "day", "2026-05-20"],
    ["2026-05-20", "week", "2026-05-18"],
    ["2026-05-18", "week", "2026-05-18"],
    ["2026-05-17", "week", "2026-05-11"],
    ["2026-05-20", "month", "2026-05-01"],
    // The rows from before this day are gone.
    ["90d", "month", "2026-03-12"],
  ] as const)("starts %s by %s on %s", (since, period, day) => {
    expect(reportStart(since, period, NOW)).toStrictEqual(new Date(day));
  });

  test.each(["", "7", "-1d", "91d", "2026-06-11", "2026-02-30", "June"])(
    'refuses "%s"',
    (since) => {
      expect(reportStart(since, undefined, NOW)).toBeUndefined();
    },
  );
});
