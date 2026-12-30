import { describe, expect, test } from "vitest";
import { periodStarts } from "@/shared/features/analytics/report-periods.ts";

describe(periodStarts, () => {
  test("lists every day, with the last one", () => {
    expect(periodStarts("2026-06-08", new Date("2026-06-10T12:00:00Z"), "day")).toStrictEqual([
      "2026-06-08",
      "2026-06-09",
      "2026-06-10",
    ]);
  });

  // A report of 90 days starts on the first day that is kept, not on a Monday.
  test("starts each week on a Monday when the report starts later", () => {
    expect(periodStarts("2026-05-21", new Date("2026-06-08T00:00:00Z"), "week")).toStrictEqual([
      "2026-05-18",
      "2026-05-25",
      "2026-06-01",
      "2026-06-08",
    ]);
  });
});
