import { readHealthReport } from "@/server/features/analytics/health-report-reads.ts";
import { answerCliReport } from "@/server/features/cli/cli-reports.ts";

export function GET(request: Request): Promise<Response> {
  return answerCliReport(request, "readHealthReport", readHealthReport);
}
