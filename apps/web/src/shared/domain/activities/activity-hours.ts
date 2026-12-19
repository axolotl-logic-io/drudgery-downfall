// When an activity takes place: every week on its weekdays, from its start
// time to its end time. Weekdays count from Sunday, 0, to Saturday, 6.
// Times are minutes after midnight in the user's time zone. An activity
// ends before its end minute, so one from 8:00 to 12:00 and one from 12:00
// to 20:00 never overlap. An end of MINUTES_PER_DAY is the midnight that
// ends the day.

const SUNDAY = 0;
const MONDAY = 1;
const TUESDAY = 2;
const WEDNESDAY = 3;
const THURSDAY = 4;
const FRIDAY = 5;
const SATURDAY = 6;
const WEEKDAYS = [MONDAY, TUESDAY, WEDNESDAY, THURSDAY, FRIDAY] as const;
const EVERY_DAY = [SUNDAY, ...WEEKDAYS, SATURDAY] as const;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const MINUTES_PER_DAY: number = MINUTES_PER_HOUR * HOURS_PER_DAY;
const HOUR_DIGITS = 2;
const MINUTE_START = 3;
// A time of day as a time input gives it: 24-hour "HH:MM".
const CLOCK_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;

interface ActivityHours {
  readonly days: readonly number[];
  readonly startMinute: number;
  readonly endMinute: number;
}

// A moment as an activity sees it: its weekday and minute of the day.
interface WeekTime {
  readonly weekday: number;
  readonly minute: number;
}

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

function isOnWeekday(hours: ActivityHours, weekday: number): boolean {
  return hours.days.includes(weekday);
}

function isActiveAt(hours: ActivityHours, at: WeekTime): boolean {
  return (
    isOnWeekday(hours, at.weekday) &&
    hours.startMinute <= at.minute &&
    at.minute < hours.endMinute
  );
}

// Activities in start-time order. Activities that start together keep their order.
function byStartTime<Hours extends ActivityHours>(
  activities: readonly Hours[],
): Hours[] {
  return activities.toSorted(
    (first, second) => first.startMinute - second.startMinute,
  );
}

// The minutes after midnight of a CLOCK_TIME. As an end, "00:00" is the
// midnight that ends the day.
function clockMinutes(clock: string, edge: "start" | "end"): number {
  const minutes =
    Number(clock.slice(0, HOUR_DIGITS)) * MINUTES_PER_HOUR +
    Number(clock.slice(MINUTE_START));
  if (edge === "end" && minutes === 0) {
    return MINUTES_PER_DAY;
  }
  return minutes;
}

// The CLOCK_TIME of minutes after midnight, as a time input takes it.
function clockTime(minutes: number): string {
  const ofDay = minutes % MINUTES_PER_DAY;
  const hour = Math.floor(ofDay / MINUTES_PER_HOUR);
  const minute = ofDay % MINUTES_PER_HOUR;
  return `${String(hour).padStart(HOUR_DIGITS, "0")}:${String(minute).padStart(HOUR_DIGITS, "0")}`;
}

export type { ActivityHours, WeekTime };
export {
  byStartTime,
  CLOCK_TIME,
  clockMinutes,
  clockTime,
  EVERY_DAY,
  FRIDAY,
  isActiveAt,
  isOnWeekday,
  MINUTES_PER_DAY,
  MINUTES_PER_HOUR,
  MONDAY,
  SATURDAY,
  SUNDAY,
  TUESDAY,
  WEEKDAYS,
  weekTimeIn,
};
