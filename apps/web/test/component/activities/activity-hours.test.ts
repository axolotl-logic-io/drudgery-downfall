import { describe, expect, test } from "vitest";
import {
  type ActivityHours,
  byStartTime,
  clockMinutes,
  clockTime,
  isActiveAt,
  LAST_CLOCK_MINUTE,
  weekTimeIn,
} from "@/shared/domain/activities/activity-hours.ts";
import { hoursLabel } from "@/shared/presentation/dates/clock-times.ts";

const SUNDAY = 0;
const MONDAY = 1;
const SATURDAY = 6;
const EVERY_DAY: readonly number[] = Array.from(
  { length: SATURDAY + 1 },
  (_, day) => day,
);
const MIDNIGHT = 0;
const EIGHT_AM = 480;
const BEFORE_EIGHT_AM = 479;
const BEFORE_NOON = 719;
const NOON = 720;
const EIGHT_PM = 1200;
const EIGHT_THIRTY_PM = 1230;
// 2:30 AM in UTC, and 9:30 PM the evening before in New York.
const MOMENT = new Date("2026-12-21T02:30:00Z");
const TWO_THIRTY_AM = 150;
const NINE_THIRTY_PM = 1290;
const CHORES: ActivityHours = {
  days: EVERY_DAY,
  startMinute: EIGHT_AM,
  endMinute: NOON,
};
const WORK: ActivityHours = {
  days: [MONDAY],
  startMinute: NOON,
  endMinute: EIGHT_PM,
};
const RELAXATION: ActivityHours = {
  days: EVERY_DAY,
  startMinute: EIGHT_PM,
  endMinute: LAST_CLOCK_MINUTE,
};

describe("activity hours", () => {
  test("takes place from its start time until its end time on its weekdays", () => {
    expect(isActiveAt(CHORES, { weekday: MONDAY, minute: EIGHT_AM })).toBe(
      true,
    );
    expect(isActiveAt(CHORES, { weekday: MONDAY, minute: BEFORE_NOON })).toBe(
      true,
    );
    expect(isActiveAt(CHORES, { weekday: MONDAY, minute: NOON })).toBe(false);
    expect(
      isActiveAt(CHORES, { weekday: MONDAY, minute: BEFORE_EIGHT_AM }),
    ).toBe(false);
    expect(isActiveAt(WORK, { weekday: MONDAY, minute: NOON })).toBe(true);
    expect(isActiveAt(WORK, { weekday: SUNDAY, minute: NOON })).toBe(false);
  });

  test("an evening activity stops at its end time", () => {
    expect(
      isActiveAt(RELAXATION, { weekday: SATURDAY, minute: EIGHT_THIRTY_PM }),
    ).toBe(true);
    expect(
      isActiveAt(RELAXATION, { weekday: SATURDAY, minute: LAST_CLOCK_MINUTE }),
    ).toBe(false);
  });

  test("orders activities by the time they start", () => {
    expect(byStartTime([RELAXATION, WORK, CHORES])).toStrictEqual([
      CHORES,
      WORK,
      RELAXATION,
    ]);
  });

  test("reads a moment's weekday and minute in the user's time zone", () => {
    expect(weekTimeIn(MOMENT, "UTC")).toStrictEqual({
      weekday: MONDAY,
      minute: TWO_THIRTY_AM,
    });
    expect(weekTimeIn(MOMENT, "America/New_York")).toStrictEqual({
      weekday: SUNDAY,
      minute: NINE_THIRTY_PM,
    });
  });

  test("converts clock times within a day", () => {
    expect(clockMinutes("00:00")).toBe(MIDNIGHT);
    expect(clockMinutes("23:59")).toBe(LAST_CLOCK_MINUTE);
    expect(clockTime(MIDNIGHT)).toBe("00:00");
    expect(clockTime(EIGHT_THIRTY_PM)).toBe("20:30");
  });

  test("shows hours in 12-hour time", () => {
    expect(hoursLabel(EIGHT_AM, NOON)).toBe("8:00 AM–12:00 PM");
    expect(hoursLabel(EIGHT_THIRTY_PM, LAST_CLOCK_MINUTE)).toBe(
      "8:30 PM–11:59 PM",
    );
  });
});
