// Dates in a person's time zone, and the moments they start at.
import type { LocalDate } from "@/domain/shared/local-date.ts";

const DAY_MS = 86_400_000;
const SECOND_MS = 1000;

function addDays(date: LocalDate, days: number): LocalDate {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

// The date of a moment in a time zone.
function localDate(moment: Date, timeZone: string): LocalDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(moment);
  function part(type: Intl.DateTimeFormatPartTypes): string {
    return parts.find((each) => each.type === type)?.value ?? "";
  }
  return `${part("year")}-${part("month")}-${part("day")}`;
}

// How far a time zone's clock is ahead of UTC at a moment, in milliseconds.
function zoneOffset(moment: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(moment);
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
  return clock - (moment - (moment % SECOND_MS));
}

// The moment a date starts: its midnight in a time zone, or the first moment
// after it where the clocks go forward at midnight.
function startOfDate(date: LocalDate, timeZone: string): Date {
  const clock = Date.parse(`${date}T00:00:00Z`);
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

export { addDays, datesUpTo, localDate, startOfDate };
