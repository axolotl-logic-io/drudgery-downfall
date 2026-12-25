import type { LocalDate } from "@/domain/shared/local-date.ts";
import { dateMoment } from "@/util/shared/local-date.ts";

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

function weekdayOf(date: LocalDate): string {
  return WEEKDAY.format(dateMoment(date));
}

function dayOfMonth(date: LocalDate): string {
  return String(Number(date.slice(-2)));
}

function monthOf(date: LocalDate): string {
  return MONTH.format(dateMoment(date));
}

function longWeekdayOf(date: LocalDate): string {
  return LONG_WEEKDAY.format(dateMoment(date));
}

export { dayOfMonth, longWeekdayOf, monthOf, weekdayOf };
