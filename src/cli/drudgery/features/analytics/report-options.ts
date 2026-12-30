import { WHO_OPTIONS } from "@/cli/shared/report-choices.ts";
import { DAYS_KEPT, TOTAL_PERIODS } from "@/shared/constants/analytics.ts";

const REPORT_OPTIONS = {
  since: {
    type: "string",
    requiresArg: true,
    // The site chooses this when the option is missing.
    defaultDescription: "7d",
    describe: `Start at a date such as 2026-06-01, or this many days ago, such as 30d. Up to ${DAYS_KEPT} days`,
  },
  ...WHO_OPTIONS,
} as const;

const PERIOD_OPTION = {
  choices: TOTAL_PERIODS,
  requiresArg: true,
  describe: "Split the numbers by this length of time",
} as const;

export { PERIOD_OPTION, REPORT_OPTIONS };
