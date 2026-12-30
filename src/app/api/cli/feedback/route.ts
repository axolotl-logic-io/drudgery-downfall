import { readIncludedAccounts } from "@/server/features/analytics/report-options.ts";
import { requestedStart } from "@/server/features/analytics/report-window.ts";
import { answerCli } from "@/server/features/cli/cli-access.ts";
import { readFeedback } from "@/server/features/feedback/feedback-reads.ts";
import {
  READ_ALL_FEEDBACK,
  READ_OWN_FEEDBACK,
  REPORT_SINCE_PARAMETER,
} from "@/shared/constants/cli.ts";
import { isForEveryone } from "@/shared/export-users.ts";
import { privateJson } from "@/shared/private-json.ts";

export function GET(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url);
  const isEveryone = isForEveryone(request);
  const since = searchParams.get(REPORT_SINCE_PARAMETER);
  return answerCli(
    request,
    isEveryone ? READ_ALL_FEEDBACK : READ_OWN_FEEDBACK,
    async (user, now) => {
      const from = since === null ? undefined : requestedStart(since, now);
      if (since !== null && (from === undefined || from > now)) {
        return "invalid-options";
      }
      return privateJson(
        await readFeedback({
          from,
          whose: isEveryone ? readIncludedAccounts(searchParams) : user.id,
        }),
      );
    },
  );
}
