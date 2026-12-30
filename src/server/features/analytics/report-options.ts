import { z } from "zod";
import { type ReportOptions, reportStart } from "@/server/features/analytics/report-window.ts";
import { TOTAL_PERIODS } from "@/shared/constants/analytics.ts";
import {
  REPORT_NO_ADMINS_PARAMETER,
  REPORT_PERIOD_PARAMETER,
  REPORT_SINCE_PARAMETER,
  REPORT_TESTS_PARAMETER,
} from "@/shared/constants/cli.ts";

const PERIOD = z.enum(TOTAL_PERIODS).optional();

/** Reads whether to count test accounts and admins. */
function readIncludedAccounts(
  searchParams: URLSearchParams,
): Pick<ReportOptions, "shouldIncludeTests" | "shouldIncludeAdmins"> {
  return {
    shouldIncludeTests: searchParams.has(REPORT_TESTS_PARAMETER),
    shouldIncludeAdmins: !searchParams.has(REPORT_NO_ADMINS_PARAMETER),
  };
}

/** Reads a report's options, or nothing when one of them can't be used. */
function readReportOptions({ url }: Request, now: Date): ReportOptions | undefined {
  const { searchParams } = new URL(url);
  const period = PERIOD.safeParse(searchParams.get(REPORT_PERIOD_PARAMETER) ?? undefined);
  if (!period.success) {
    return undefined;
  }
  const from = reportStart(searchParams.get(REPORT_SINCE_PARAMETER) ?? undefined, period.data, now);
  return from === undefined
    ? undefined
    : {
        from,
        period: period.data,
        ...readIncludedAccounts(searchParams),
        now,
      };
}

export { readIncludedAccounts, readReportOptions };
