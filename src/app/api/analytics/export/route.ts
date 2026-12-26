import { HTTP_STATUS } from "@/server/constants/http-status.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { exportResponse } from "@/server/features/analytics/export-response.ts";
import { isFromThisSite } from "@/server/features/analytics/small-json.ts";
import { systemNow } from "@/shared/clock.ts";
import {
  EXPORT_USERS_ALL,
  EXPORT_USERS_PARAMETER,
} from "@/shared/constants/export-file.ts";

const NO_STORE = { "Cache-Control": "private, no-store" } as const;

const REFUSALS = {
  busy: HTTP_STATUS.serviceUnavailable,
  limited: HTTP_STATUS.tooManyRequests,
  refused: HTTP_STATUS.notFound,
} as const;

function refuse(status: number): Response {
  return new Response(null, { status, headers: NO_STORE });
}

// A link on another site stops at the first check, so it can't start a
// download or use up someone's five exports.
export async function GET(request: Request): Promise<Response> {
  if (!isFromThisSite(request)) {
    return refuse(HTTP_STATUS.forbidden);
  }
  const user = await currentUser();
  if (user === undefined) {
    return refuse(HTTP_STATUS.unauthorized);
  }
  const { searchParams } = new URL(request.url);
  const answer = await exportResponse({
    user: user.id,
    isEveryone: searchParams.get(EXPORT_USERS_PARAMETER) === EXPORT_USERS_ALL,
    headers: request.headers,
    now: systemNow(),
  });
  return typeof answer === "string" ? refuse(REFUSALS[answer]) : answer;
}
