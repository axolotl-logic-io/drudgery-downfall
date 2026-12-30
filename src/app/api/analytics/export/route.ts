import { answerThisSite } from "@/server/features/accounts/browser-access.ts";
import { exportResponse } from "@/server/features/analytics/export-response.ts";
import { isForEveryone } from "@/server/shared/export/export-users.ts";

// A link on another site is refused first, so it can't start a download or use
// up someone's five exports.
export function GET(request: Request): Promise<Response> {
  return answerThisSite(request, async ({ id }, now) => {
    const answer = await exportResponse({
      user: id,
      isEveryone: isForEveryone(request),
      headers: request.headers,
      now,
    });
    return answer === "refused" ? "not-found" : answer;
  });
}
