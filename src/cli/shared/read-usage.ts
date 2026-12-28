import {
  REPORT_PROBLEMS,
  type ReportChoices,
  reportQuery,
} from "@/cli/shared/report-choices.ts";
import { type ReadOptions, readSite } from "@/cli/shared/site-requests.ts";
import {
  USE_REPORT,
  type UseReport,
} from "@/domain/features/analytics/reports.ts";
import { CLI_USAGE_PATH } from "@/shared/constants/cli.ts";

async function readUsage(
  choices: ReportChoices,
  options?: ReadOptions,
): Promise<UseReport> {
  return await readSite(USE_REPORT, {
    ...options,
    path: CLI_USAGE_PATH,
    query: reportQuery(choices),
    words: REPORT_PROBLEMS,
  });
}

export { readUsage };
