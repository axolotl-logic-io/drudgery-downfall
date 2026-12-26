import { readUsageReport } from "@/server/features/analytics/usage-report-reads.ts";
import { answerCliReport } from "@/server/features/cli/cli-reports.ts";

export function GET(request: Request): Promise<Response> {
  return answerCliReport(request, "readUsageReport", readUsageReport);
}
