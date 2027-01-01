import type { LocalDate } from "@/domain/shared/local-date.ts";
import { dateMoment } from "@/shared/local-date.ts";

const WEEKDAY = new Intl.DateTimeFormat("en", {
  weekday: "short",
  timeZone: "UTC",
});
const MONTH = new Intl.DateTimeFormat("en", {
  month: "short",
  timeZone: "UTC",
});
const MONTH_AND_YEAR = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const LONG_WEEKDAY = new Intl.DateTimeFormat("en", {
  weekday: "long",
  timeZone: "UTC",
});

function weekdayOf(date: LocalDate): string {
  return WEEKDAY.format(dateMoment(date));
}

/** The short name of a day of the week, where Monday is 1. */
function weekdayName(day: number): string {
  // 2024 started on a Monday.
  return WEEKDAY.format(Date.UTC(2024, 0, day));
}

function longWeekdayName(day: number): string {
  return LONG_WEEKDAY.format(Date.UTC(2024, 0, day));
}

function dayOfMonth(date: LocalDate): string {
  return String(Number(date.slice(-2)));
}

function monthOf(date: LocalDate): string {
  return MONTH.format(dateMoment(date));
}

/** Such as "Thu, Dec 31". */
function dayName(date: LocalDate): string {
  return `${weekdayOf(date)}, ${monthOf(date)} ${dayOfMonth(date)}`;
}

/** Such as "December 2026". */
function monthAndYear(date: LocalDate): string {
  return MONTH_AND_YEAR.format(dateMoment(date));
}

function longWeekdayOf(date: LocalDate): string {
  return LONG_WEEKDAY.format(dateMoment(date));
}

export {
  dayName,
  dayOfMonth,
  longWeekdayName,
  longWeekdayOf,
  monthAndYear,
  monthOf,
  weekdayName,
  weekdayOf,
};
