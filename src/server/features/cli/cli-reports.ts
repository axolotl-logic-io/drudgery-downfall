import { readReportOptions } from "@/server/features/analytics/report-options.ts";
import type { ReportOptions } from "@/server/features/analytics/report-window.ts";
import { answerCli } from "@/server/features/cli/cli-access.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { READ_ALL_ANALYTICS } from "@/shared/constants/cli.ts";
import { privateJson } from "@/shared/private-json.ts";

/** Answers an admin's request for a report about everyone. */
function answerCliReport(
  request: Request,
  operation: string,
  read: (options: ReportOptions) => Promise<object>,
): Promise<Response> {
  return answerCli(request, READ_ALL_ANALYTICS, async (user, now) => {
    const options = readReportOptions(request, now);
    if (options === undefined) {
      return "invalid-options";
    }
    return privateJson(await withAppErrors(operation, () => read(options), user.id));
  });
}

export { answerCliReport };
