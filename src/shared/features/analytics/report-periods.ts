import type { TotalPeriod } from "@/domain/features/analytics/usage-event.ts";
import { DAYS_PER_WEEK, MS_PER_DAY } from "@/shared/constants/time.ts";
import { utcDate } from "@/shared/utc-date.ts";

// Weeks start on Monday, as in the totals. 1970-01-05 was a Monday.
const FIRST_MONDAY: number = Date.parse("1970-01-05");
const MS_PER_WEEK: number = DAYS_PER_WEEK * MS_PER_DAY;

const PERIOD_MS = { day: MS_PER_DAY, week: MS_PER_WEEK } as const;
type ChartPeriod = keyof typeof PERIOD_MS;

/** The first day of the week or month that a UTC day is in. */
function periodStart(day: Date, period: TotalPeriod): Date {
  if (period === "month") {
    return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth()));
  }
  if (period === "week") {
    const weeks = Math.floor((day.getTime() - FIRST_MONDAY) / MS_PER_WEEK);
    return new Date(FIRST_MONDAY + weeks * MS_PER_WEEK);
  }
  return day;
}

/**
 * The date that every day or week of a report starts on, oldest first. A report
 * leaves out the ones that nobody used the site in. Its first week can start
 * before the report does.
 */
function periodStarts(
  since: string,
  until: Date,
  period: ChartPeriod,
): readonly string[] {
  const starts: string[] = [];
  let start = periodStart(new Date(since), period);
  while (start <= until) {
    starts.push(utcDate(start));
    start = new Date(start.getTime() + PERIOD_MS[period]);
  }
  return starts;
}

export type { ChartPeriod };
export { periodStart, periodStarts };
