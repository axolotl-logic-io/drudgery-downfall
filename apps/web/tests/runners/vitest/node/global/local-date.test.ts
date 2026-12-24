import { describe, expect, test } from "vitest";
import { localDate, startOfDate } from "@/util/shared/local-date.ts";

describe(localDate, () => {
  test("gives the date in the time zone, not in UTC", () => {
    const moment = new Date("2026-11-20T03:30:00Z");

    expect(localDate(moment, "UTC")).toBe("2026-11-20");
    expect(localDate(moment, "America/Los_Angeles")).toBe("2026-11-19");
    expect(localDate(moment, "Pacific/Auckland")).toBe("2026-11-20");
    expect(
      localDate(new Date("2026-11-20T12:00:00Z"), "Pacific/Auckland"),
    ).toBe("2026-11-21");
  });
});

describe(startOfDate, () => {
  test.for([
    ["2026-11-20", "Pacific/Auckland", "2026-11-19T11:00:00.000Z"],
    ["2027-03-15", "America/New_York", "2027-03-15T04:00:00.000Z"],
    // The clocks go forward at midnight, so the date starts at 01:00.
    ["2027-09-05", "America/Santiago", "2027-09-05T04:00:00.000Z"],
    ["2027-03-14", "America/Havana", "2027-03-14T05:00:00.000Z"],
    ["2027-03-28", "Atlantic/Azores", "2027-03-28T01:00:00.000Z"],
  ] as const)("%s in %s starts at %s", ([date, timeZone, start]) => {
    expect(startOfDate(date, timeZone).toISOString()).toBe(start);
  });
});
