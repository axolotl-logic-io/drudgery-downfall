import { requestedStart } from "@/server/features/analytics/report-window.ts";
import {
  answerCli,
  cliAnswer,
  cliProblem,
} from "@/server/features/cli/cli-access.ts";
import { readFeedback } from "@/server/features/feedback/feedback-reads.ts";
import {
  READ_ALL_FEEDBACK,
  READ_OWN_FEEDBACK,
  REPORT_NO_ADMINS_PARAMETER,
  REPORT_SINCE_PARAMETER,
  REPORT_TESTS_PARAMETER,
} from "@/shared/constants/cli.ts";
import {
  EXPORT_USERS_ALL,
  EXPORT_USERS_PARAMETER,
} from "@/shared/constants/export-file.ts";

export function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const isEveryone =
    searchParams.get(EXPORT_USERS_PARAMETER) === EXPORT_USERS_ALL;
  const since = searchParams.get(REPORT_SINCE_PARAMETER);
  return answerCli(
    request,
    isEveryone ? READ_ALL_FEEDBACK : READ_OWN_FEEDBACK,
    async (user, now) => {
      const from = since === null ? undefined : requestedStart(since, now);
      if (since !== null && (from === undefined || from > now)) {
        return cliProblem("invalid-options");
      }
      return cliAnswer(
        await readFeedback({
          from,
          whose: isEveryone
            ? {
                shouldIncludeTests: searchParams.has(REPORT_TESTS_PARAMETER),
                shouldIncludeAdmins: !searchParams.has(
                  REPORT_NO_ADMINS_PARAMETER,
                ),
              }
            : user.id,
        }),
      );
    },
  );
}
