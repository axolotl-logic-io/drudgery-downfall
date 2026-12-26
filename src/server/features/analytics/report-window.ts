import { type SQL, sql } from "drizzle-orm";
import {
  IS_FROM_REAL_ACCOUNT,
  startOfUtcDay,
} from "#src/server/features/analytics/counted-rows.ts";
import {
  inTransaction,
  type Transaction,
} from "#src/server/shared/db/client.ts";
import { databaseInstant } from "#src/server/shared/db/database-clock.ts";
import { MS_PER_DAY } from "#src/shared/constants/time.ts";

interface ReportOptions {
  readonly days: number;
  readonly shouldIncludeTests: boolean;
  readonly now: Date;
}

interface ReportWindow {
  readonly from: SQL;
  // For a table or subquery with the alias "saved".
  readonly isIncluded: SQL;
}

// Repeated taps of one UTC day share a row with the time of the first tap. A
// window that began during a day would leave out all of them.
function firstReportDay({ days, now }: ReportOptions): Date {
  return new Date(startOfUtcDay(now).getTime() - days * MS_PER_DAY);
}

function reportWindow(options: ReportOptions): ReportWindow {
  const { shouldIncludeTests, now } = options;
  const from = databaseInstant(firstReportDay(options));
  const isInTime = sql`saved.at >= ${from} and saved.at <= ${databaseInstant(now)}`;
  return {
    from,
    isIncluded: shouldIncludeTests
      ? isInTime
      : sql`${isInTime} and ${IS_FROM_REAL_ACCOUNT}`,
  };
}

// Every table of a report shows the same moment, and a report changes nothing.
function readReport<T>(read: (tx: Transaction) => Promise<T>): Promise<T> {
  return inTransaction(read, {
    accessMode: "read only",
    isolationLevel: "repeatable read",
  });
}

export type { ReportOptions, ReportWindow };
export { firstReportDay, readReport, reportWindow };
