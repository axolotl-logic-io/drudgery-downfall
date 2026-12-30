import { BROWSER_ERRORS } from "@/domain/features/analytics/error-report.ts";
import { isFromThisSite } from "@/server/features/accounts/browser-access.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { countSender } from "@/server/features/accounts/rate-limits.ts";
import { saveBrowserErrors } from "@/server/features/analytics/browser-errors.ts";
import { readSmallJson } from "@/server/features/analytics/small-json.ts";
import { saveLater } from "@/server/shared/analytics/save-later.ts";
import { withAppErrors } from "@/server/shared/errors/to-app-error.ts";
import { appErrorCaseOf } from "@/shared/app-error.ts";
import { systemNow } from "@/shared/clock.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";

const LIMIT = { name: "tracking-errors", requests: 60, windowMinutes: 15 } as const;
const BODY_MAX_BYTES = 131_072;

async function receive(request: Request): Promise<number> {
  const at = systemNow();
  const { headers } = request;
  const account = (await currentUser())?.id;
  const answer = await withAppErrors(
    "countTrackingRequest",
    () => countSender(LIMIT, account ?? headers, at),
    account,
  );
  if (answer === "limited") {
    return HTTP_STATUS.tooManyRequests;
  }
  const body = await readSmallJson(request, BODY_MAX_BYTES);
  if (body.kind === "too-large") {
    return HTTP_STATUS.contentTooLarge;
  }
  const report = BROWSER_ERRORS.safeParse(body.kind === "read" ? body.value : undefined);
  if (!report.success) {
    return HTTP_STATUS.badRequest;
  }
  const userAgent = headers.get("user-agent") ?? "";
  saveLater(() => saveBrowserErrors(report.data.errors, { account, userAgent, at }));
  return HTTP_STATUS.noContent;
}

// The answer never says whether the site saved anything.
async function receiveBrowserErrors(request: Request): Promise<number> {
  if (!isFromThisSite(request)) {
    return HTTP_STATUS.forbidden;
  }
  try {
    return await receive(request);
  } catch (error) {
    // The server's own failure is logged already. Another error in the browser
    // would only bring another report.
    if (appErrorCaseOf(error) !== undefined) {
      return HTTP_STATUS.noContent;
    }
    throw error;
  }
}

export { receiveBrowserErrors };
