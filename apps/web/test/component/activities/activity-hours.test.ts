import { describe, expect, test } from "vitest";
import {
  type ActivityHours,
  byStartTime,
  clockMinutes,
  clockTime,
  isActiveAt,
  MINUTES_PER_DAY,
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
const LAST_MINUTE = 1439;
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
  endMinute: MINUTES_PER_DAY,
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

  test("an activity ending at midnight runs through the last minute of the day", () => {
    expect(
      isActiveAt(RELAXATION, { weekday: SATURDAY, minute: LAST_MINUTE }),
    ).toBe(true);
    expect(isActiveAt(RELAXATION, { weekday: SUNDAY, minute: MIDNIGHT })).toBe(
      false,
    );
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

  test("reads 12:00 AM as the end of the day when it ends an activity", () => {
    expect(clockMinutes("00:00", "start")).toBe(MIDNIGHT);
    expect(clockMinutes("00:00", "end")).toBe(MINUTES_PER_DAY);
    expect(clockMinutes("20:30", "end")).toBe(EIGHT_THIRTY_PM);
    expect(clockTime(MINUTES_PER_DAY)).toBe("00:00");
    expect(clockTime(EIGHT_THIRTY_PM)).toBe("20:30");
  });

  test("shows hours in 12-hour time", () => {
    expect(hoursLabel(EIGHT_AM, NOON)).toBe("8:00 AM–12:00 PM");
    expect(hoursLabel(EIGHT_THIRTY_PM, MINUTES_PER_DAY)).toBe(
      "8:30 PM–12:00 AM",
    );
  });
});
