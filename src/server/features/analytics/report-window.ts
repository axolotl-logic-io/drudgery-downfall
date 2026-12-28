import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import type { TotalPeriod } from "#src/domain/features/analytics/usage-event.ts";
import {
  firstKeptDay,
  IS_FROM_REAL_ACCOUNT,
  startOfUtcDay,
} from "#src/server/features/analytics/counted-rows.ts";
import {
  inTransaction,
  type Transaction,
} from "#src/server/shared/db/client.ts";
import { databaseInstant } from "#src/server/shared/db/database-clock.ts";
import { users } from "#src/server/shared/db/tables/users.ts";
import { DAYS_PER_WEEK, MS_PER_DAY } from "#src/shared/constants/time.ts";

interface ReportOptions {
  /** The start of a UTC day. */
  readonly from: Date;
  readonly period?: TotalPeriod | undefined;
  readonly shouldIncludeTests: boolean;
  readonly shouldIncludeAdmins: boolean;
  readonly now: Date;
}

interface ReportWindow {
  readonly from: SQL;
  // For a table or subquery with the alias "saved".
  readonly isIncluded: SQL;
}

const DEFAULT_DAYS = 7;
const DATE_LENGTH = 10;
const DAY_COUNT = /^(?<days>\d{1,3})d$/u;
const DATE = z.iso.date();
// Weeks start on Monday, as in the totals. 1970-01-05 was a Monday.
const FIRST_MONDAY: number = Date.parse("1970-01-05");
const MS_PER_WEEK: number = DAYS_PER_WEEK * MS_PER_DAY;

// Signed-out errors have no account, so they stay in.
const IS_NOT_FROM_ADMIN: SQL = sql`not exists (
  select from ${users} as admins
  where admins.id = saved.user_id and admins.is_admin
)`;

function utcDate(at: Date): string {
  return at.toISOString().slice(0, DATE_LENGTH);
}

function daysBefore(now: Date, days: number): Date {
  return new Date(startOfUtcDay(now).getTime() - days * MS_PER_DAY);
}

/** The start of the UTC day that a date, or a number of days, names. */
// Repeated taps of one UTC day share a row with the time of the first tap. A
// window that began during a day would leave out all of them.
function requestedStart(since: string, now: Date): Date | undefined {
  const { days } = DAY_COUNT.exec(since)?.groups ?? {};
  if (days !== undefined) {
    return daysBefore(now, Number(days));
  }
  return DATE.safeParse(since).success ? new Date(since) : undefined;
}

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
 * The first day of a report, from a date or a number of days such as `30d`. It
 * goes back to the start of its week or month if those days are still kept.
 */
function reportStart(
  since: string | undefined,
  period: TotalPeriod | undefined,
  now: Date,
): Date | undefined {
  const day = requestedStart(since ?? `${DEFAULT_DAYS}d`, now);
  const firstKept = firstKeptDay(now);
  if (day === undefined || day < firstKept || day > now) {
    return undefined;
  }
  const start = period === undefined ? day : periodStart(day, period);
  return new Date(Math.max(start.getTime(), firstKept.getTime()));
}

/** The day, week, or month of a time, or null in a report without them. */
function startsOn(at: SQL, { period }: ReportOptions): SQL {
  return period === undefined
    ? sql`null::text`
    : sql`date_trunc(${period}::text, ${at} at time zone 'UTC')::date::text`;
}

function reportWindow(options: ReportOptions): ReportWindow {
  const { shouldIncludeTests, shouldIncludeAdmins, now } = options;
  const from = databaseInstant(options.from);
  const isInTime = sql`saved.at >= ${from} and saved.at <= ${databaseInstant(now)}`;
  const conditions = [
    isInTime,
    ...(shouldIncludeTests ? [] : [IS_FROM_REAL_ACCOUNT]),
    ...(shouldIncludeAdmins ? [] : [IS_NOT_FROM_ADMIN]),
  ];
  return { from, isIncluded: sql.join(conditions, sql` and `) };
}

// Every table of a report shows the same moment, and a report changes nothing.
function readReport<T>(read: (tx: Transaction) => Promise<T>): Promise<T> {
  return inTransaction(read, {
    accessMode: "read only",
    isolationLevel: "repeatable read",
  });
}

export type { ReportOptions, ReportWindow };
export {
  readReport,
  reportStart,
  reportWindow,
  requestedStart,
  startsOn,
  utcDate,
};
