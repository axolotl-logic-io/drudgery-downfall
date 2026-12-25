// Dates in a person's time zone, and the moments they start at.
import { MS_PER_DAY, MS_PER_SECOND } from "@/constants/shared/time.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";

type FormatsByZone = Map<string, Intl.DateTimeFormat>;

// The formats made so far, by time zone. Making one is slow, and replaying a
// user's health reads several dates for each of their check-offs.
const DATE_FORMATS: FormatsByZone = new Map();
const CLOCK_FORMATS: FormatsByZone = new Map();

function formatIn(
  formats: FormatsByZone,
  timeZone: string,
  make: () => Intl.DateTimeFormat,
): Intl.DateTimeFormat {
  const made = formats.get(timeZone);
  if (made !== undefined) {
    return made;
  }
  const format = make();
  formats.set(timeZone, format);
  return format;
}

// The start of a date in UTC.
function dateMoment(date: LocalDate): Date {
  return new Date(`${date}T00:00:00Z`);
}

function addDays(date: LocalDate, days: number): LocalDate {
  return new Date(dateMoment(date).getTime() + days * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

// The date of a moment in a time zone.
function localDate(moment: Date, timeZone: string): LocalDate {
  const parts = formatIn(
    DATE_FORMATS,
    timeZone,
    () =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }),
  ).formatToParts(moment);
  function part(type: Intl.DateTimeFormatPartTypes): string {
    return parts.find((each) => each.type === type)?.value ?? "";
  }
  return `${part("year")}-${part("month")}-${part("day")}`;
}

// How far a time zone's clock is ahead of UTC at a moment, in milliseconds.
function zoneOffset(moment: number, timeZone: string): number {
  const parts = formatIn(
    CLOCK_FORMATS,
    timeZone,
    () =>
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        hourCycle: "h23",
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        second: "numeric",
      }),
  ).formatToParts(moment);
  function part(type: Intl.DateTimeFormatPartTypes): number {
    return Number(parts.find((each) => each.type === type)?.value ?? 0);
  }
  const clock = Date.UTC(
    part("year"),
    part("month") - 1,
    part("day"),
    part("hour"),
    part("minute"),
    part("second"),
  );
  return clock - (moment - (moment % MS_PER_SECOND));
}

// The moment a date starts: its midnight in a time zone, or the first moment
// after it where the clocks go forward at midnight.
function startOfDate(date: LocalDate, timeZone: string): Date {
  const clock = dateMoment(date).getTime();
  const guess = clock - zoneOffset(clock, timeZone);
  const start = new Date(clock - zoneOffset(guess, timeZone));
  if (localDate(start, timeZone) === date) {
    return start;
  }
  return new Date(guess);
}

// The count dates up to last, oldest first.
function datesUpTo(last: LocalDate, count: number): LocalDate[] {
  return Array.from({ length: count }, (_, place) =>
    addDays(last, place - count + 1),
  );
}

export { addDays, dateMoment, datesUpTo, localDate, startOfDate };
