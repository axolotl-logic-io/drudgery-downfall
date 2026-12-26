import type { CommandInput, CommandOption } from "#src/cli/base/command.ts";
import { CommandInputError } from "#src/cli/base/command-input-error.ts";
import type { CliProblem } from "#src/domain/features/accounts/cli-account.ts";
import { DAYS_KEPT, TOTAL_PERIODS } from "#src/shared/constants/analytics.ts";
import {
  REPORT_PERIOD_PARAMETER,
  REPORT_SINCE_PARAMETER,
  REPORT_TESTS_PARAMETER,
} from "#src/shared/constants/cli.ts";

const SINCE = "since";
const PERIOD = "period";
const INCLUDE_TESTS = "include-tests";

const PERIODS: readonly string[] = TOTAL_PERIODS;

const SINCE_OPTION: CommandOption = {
  name: SINCE,
  value: "WHEN",
  help: `Start at a date such as 2026-06-01, or this many days ago, such as 30d. Up to ${DAYS_KEPT} days. The default is 7d`,
};
const PERIOD_OPTION: CommandOption = {
  name: PERIOD,
  value: "PERIOD",
  help: `Split the numbers by ${PERIODS.join(", ")}`,
};
const TESTS_OPTION: CommandOption = {
  name: INCLUDE_TESTS,
  help: "Count test accounts too",
};

const REPORT_PROBLEMS: Partial<Record<CliProblem, string>> = {
  "invalid-options": `--${SINCE} takes a date such as 2026-06-01, or a number of days such as 30d. It can go back ${DAYS_KEPT} days.`,
};

/** The options in the form that the site reads. The site checks the date. */
function reportQuery({ values, flags }: CommandInput): URLSearchParams {
  const query = new URLSearchParams();
  const since = values.get(SINCE);
  if (since !== undefined) {
    query.set(REPORT_SINCE_PARAMETER, since);
  }
  const period = values.get(PERIOD);
  if (period !== undefined) {
    if (!PERIODS.includes(period)) {
      throw new CommandInputError(
        `--${PERIOD} takes one of these: ${PERIODS.join(", ")}.`,
      );
    }
    query.set(REPORT_PERIOD_PARAMETER, period);
  }
  if (flags.has(INCLUDE_TESTS)) {
    query.set(REPORT_TESTS_PARAMETER, "");
  }
  return query;
}

function reportHeading(since: string, { flags }: CommandInput): string {
  const tests = flags.has(INCLUDE_TESTS) ? "with" : "without";
  return `Since ${since} (UTC), ${tests} test accounts`;
}

export {
  PERIOD_OPTION,
  REPORT_PROBLEMS,
  reportHeading,
  reportQuery,
  SINCE_OPTION,
  TESTS_OPTION,
};
