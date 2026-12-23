// When a schedule takes place: every week on its weekdays, from its start
// time to its end time. Weekdays count from Sunday, 0, to Saturday, 6.
// Times are minutes after midnight in the user's time zone. A schedule
// ends before its end minute, so one from 8:00 to 12:00 and one from 12:00
// to 20:00 never overlap.

import { MINUTES_PER_HOUR } from "@/constants/shared/time.ts";
import type {
  ScheduleHours,
  WeekTime,
} from "@/domain/features/schedules/schedule-hours.ts";

// The weekday and minute of the day of a moment in a time zone.
function weekTimeIn(moment: Date, timeZone: string): WeekTime {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
  }).formatToParts(moment);
  function part(type: Intl.DateTimeFormatPartTypes): number {
    return Number(parts.find((each) => each.type === type)?.value ?? 0);
  }
  const date = new Date(Date.UTC(part("year"), part("month") - 1, part("day")));
  return {
    weekday: date.getUTCDay(),
    minute: part("hour") * MINUTES_PER_HOUR + part("minute"),
  };
}

function isOnWeekday(hours: ScheduleHours, weekday: number): boolean {
  return hours.days.includes(weekday);
}

function isActiveAt(hours: ScheduleHours, at: WeekTime): boolean {
  return (
    isOnWeekday(hours, at.weekday) &&
    hours.startMinute <= at.minute &&
    at.minute < hours.endMinute
  );
}

// Schedules in start-time order. Schedules that start together keep their order.
function byStartTime<Hours extends ScheduleHours>(
  schedules: readonly Hours[],
): Hours[] {
  return schedules.toSorted(
    (first, second) => first.startMinute - second.startMinute,
  );
}

export { byStartTime, isActiveAt, isOnWeekday, weekTimeIn };
