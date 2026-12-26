import { answerCliExport } from "@/server/features/cli/cli-exports.ts";
import { feedbackExportResponse } from "@/server/features/feedback/feedback-export.ts";
import {
  READ_ALL_FEEDBACK,
  READ_OWN_FEEDBACK,
} from "@/shared/constants/cli.ts";

export function GET(request: Request): Promise<Response> {
  return answerCliExport(request, {
    own: READ_OWN_FEEDBACK,
    all: READ_ALL_FEEDBACK,
    start: feedbackExportResponse,
  });
}
