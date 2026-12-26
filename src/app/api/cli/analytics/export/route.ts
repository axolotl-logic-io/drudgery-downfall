import { exportResponse } from "@/server/features/analytics/export-response.ts";
import { answerCli, cliProblem } from "@/server/features/cli/cli-access.ts";
import {
  READ_ALL_ANALYTICS,
  READ_OWN_ANALYTICS,
} from "@/shared/constants/cli.ts";
import {
  EXPORT_USERS_ALL,
  EXPORT_USERS_PARAMETER,
} from "@/shared/constants/export-file.ts";

export function GET(request: Request): Promise<Response> {
  const { headers, url } = request;
  const isEveryone =
    new URL(url).searchParams.get(EXPORT_USERS_PARAMETER) === EXPORT_USERS_ALL;
  return answerCli(
    request,
    isEveryone ? READ_ALL_ANALYTICS : READ_OWN_ANALYTICS,
    async (user, now) => {
      const answer = await exportResponse({
        user: user.id,
        isEveryone,
        headers,
        now,
      });
      if (typeof answer !== "string") {
        return answer;
      }
      return cliProblem(answer === "refused" ? "admins-only" : answer);
    },
  );
}
