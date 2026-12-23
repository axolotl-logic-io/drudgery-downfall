// The parts of a calendar date as the site writes them: its weekday, day of
// the month and month.

import type { LocalDate } from "@/domain/shared/local-date.ts";

// Each part of a calendar date, the same on the server and in every
// browser, since the date already is the user's own.
const WEEKDAY = new Intl.DateTimeFormat("en", {
  weekday: "short",
  timeZone: "UTC",
});
const MONTH = new Intl.DateTimeFormat("en", {
  month: "short",
  timeZone: "UTC",
});
const LONG_WEEKDAY = new Intl.DateTimeFormat("en", {
  weekday: "long",
  timeZone: "UTC",
});
const LONG_MONTH = new Intl.DateTimeFormat("en", {
  month: "long",
  timeZone: "UTC",
});

// The start of a date in UTC, the zone the formats use.
function dateMoment(date: LocalDate): Date {
  return new Date(`${date}T00:00:00Z`);
}

function weekdayOf(date: LocalDate): string {
  return WEEKDAY.format(dateMoment(date));
}

function dayOfMonth(date: LocalDate): string {
  return String(Number(date.slice(-2)));
}

// A date's month, shortened: "Nov".
function monthOf(date: LocalDate): string {
  return MONTH.format(dateMoment(date));
}

// A date's weekday in full: "Thursday".
function longWeekdayOf(date: LocalDate): string {
  return LONG_WEEKDAY.format(dateMoment(date));
}

// A date's month in full: "December".
function longMonthOf(date: LocalDate): string {
  return LONG_MONTH.format(dateMoment(date));
}

export {
  dateMoment,
  dayOfMonth,
  longMonthOf,
  longWeekdayOf,
  monthOf,
  weekdayOf,
};
