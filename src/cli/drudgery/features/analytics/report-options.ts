import type { CliProblem } from "#src/domain/features/accounts/cli-account.ts";
import type { TotalPeriod } from "#src/domain/features/analytics/usage-event.ts";
import { DAYS_KEPT, TOTAL_PERIODS } from "#src/shared/constants/analytics.ts";
import {
  REPORT_NO_ADMINS_PARAMETER,
  REPORT_PERIOD_PARAMETER,
  REPORT_SINCE_PARAMETER,
  REPORT_TESTS_PARAMETER,
} from "#src/shared/constants/cli.ts";

const REPORT_OPTIONS = {
  since: {
    type: "string",
    requiresArg: true,
    // The site chooses this when the option is missing.
    defaultDescription: "7d",
    describe: `Start at a date such as 2026-06-01, or this many days ago, such as 30d. Up to ${DAYS_KEPT} days`,
  },
  "include-tests": { type: "boolean", describe: "Count test accounts too" },
  "exclude-admins": { type: "boolean", describe: "Leave admins out" },
} as const;

const PERIOD_OPTION = {
  choices: TOTAL_PERIODS,
  requiresArg: true,
  describe: "Split the numbers by this length of time",
} as const;

interface ReportChoices {
  readonly since: string | undefined;
  readonly period?: TotalPeriod | undefined;
  readonly includeTests: boolean | undefined;
  readonly excludeAdmins: boolean | undefined;
}

const REPORT_PROBLEMS: Partial<Record<CliProblem, string>> = {
  "invalid-options": `--since takes a date such as 2026-06-01, or a number of days such as 30d. It can go back ${DAYS_KEPT} days.`,
};

/** The options in the form that the site reads. The site checks the date. */
function reportQuery({
  since,
  period,
  includeTests,
  excludeAdmins,
}: ReportChoices): URLSearchParams {
  const query = new URLSearchParams();
  if (since !== undefined) {
    query.set(REPORT_SINCE_PARAMETER, since);
  }
  if (period !== undefined) {
    query.set(REPORT_PERIOD_PARAMETER, period);
  }
  if (includeTests === true) {
    query.set(REPORT_TESTS_PARAMETER, "");
  }
  if (excludeAdmins === true) {
    query.set(REPORT_NO_ADMINS_PARAMETER, "");
  }
  return query;
}

/** Says which accounts a report counts. */
function whoCounts({
  includeTests,
  excludeAdmins,
}: Pick<ReportChoices, "excludeAdmins" | "includeTests">): string {
  const admins = excludeAdmins === true ? "without" : "with";
  const tests = includeTests === true ? "with" : "without";
  return `${admins} admins, ${tests} test accounts`;
}

function reportHeading(since: string, choices: ReportChoices): string {
  return `Since ${since} (UTC), ${whoCounts(choices)}`;
}

interface Sender {
  /** Empty when nobody was signed in. */
  readonly userId: string | null;
  readonly isTestAccount: boolean;
}

function accountText({ userId, isTestAccount }: Sender): string {
  return isTestAccount
    ? `${userId ?? "-"} (test account)`
    : (userId ?? "signed out");
}

export type { ReportChoices };
export {
  accountText,
  PERIOD_OPTION,
  REPORT_OPTIONS,
  REPORT_PROBLEMS,
  reportHeading,
  reportQuery,
  whoCounts,
};
