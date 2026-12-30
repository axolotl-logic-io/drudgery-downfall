import { describe, expect, test } from "vitest";
import { addPeriods, periodOf } from "@/rules/features/streaks/streaks.ts";

const TODAY = "2026-11-20";
const WEEK = 7;

describe("periods", () => {
  test("a week starts on Monday and a month on the 1st", () => {
    expect(periodOf(TODAY, "daily")).toBe(TODAY);
    expect(periodOf(TODAY, "weekly")).toBe("2026-11-16");
    expect(periodOf("2026-11-22", "weekly")).toBe("2026-11-16");
    expect(periodOf("2026-11-23", "weekly")).toBe("2026-11-23");
    expect(periodOf(TODAY, "monthly")).toBe("2026-11-01");
  });

  test("periods step across months and years", () => {
    expect(addPeriods(TODAY, "daily", -WEEK)).toBe("2026-11-13");
    expect(addPeriods(TODAY, "weekly", -3)).toBe("2026-10-26");
    expect(addPeriods("2026-01-31", "monthly", -1)).toBe("2025-12-01");
    expect(addPeriods(TODAY, "monthly", 2)).toBe("2027-01-01");
  });
});
