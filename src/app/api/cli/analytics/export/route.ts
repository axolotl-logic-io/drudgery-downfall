import { exportResponse } from "@/server/features/analytics/export-response.ts";
import { answerCliExport } from "@/server/features/cli/cli-exports.ts";
import {
  READ_ALL_ANALYTICS,
  READ_OWN_ANALYTICS,
} from "@/shared/constants/cli.ts";

export function GET(request: Request): Promise<Response> {
  return answerCliExport(request, {
    own: READ_OWN_ANALYTICS,
    all: READ_ALL_ANALYTICS,
    start: exportResponse,
  });
}
