import {
  REPORT_PROBLEMS,
  type ReportChoices,
  reportQuery,
} from "@/cli/shared/report-choices.ts";
import { type ReadOptions, readSite } from "@/cli/shared/site-requests.ts";
import {
  HEALTH_REPORT,
  type HealthReport,
} from "@/domain/features/analytics/reports.ts";
import { CLI_HEALTH_PATH } from "@/shared/constants/cli.ts";

const CLS_DIGITS = 2;

/** A page speed with its unit. CLS has none. */
function measured(metric: string, value: number): string {
  return metric === "CLS"
    ? value.toFixed(CLS_DIGITS)
    : `${Math.round(value)} ms`;
}

async function readHealth(
  choices: ReportChoices,
  options?: ReadOptions,
): Promise<HealthReport> {
  return await readSite(HEALTH_REPORT, {
    ...options,
    path: CLI_HEALTH_PATH,
    query: reportQuery(choices),
    words: REPORT_PROBLEMS,
  });
}

export { measured, readHealth };
