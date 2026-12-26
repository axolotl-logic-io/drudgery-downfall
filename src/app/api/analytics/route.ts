import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import {
  USAGE_REPORT,
  type UsageAnswer,
} from "@/domain/features/analytics/usage-report.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import {
  isFromThisSite,
  readSmallJson,
} from "@/server/features/analytics/small-json.ts";
import { admitUsage } from "@/server/features/analytics/usage-admission.ts";
import { saveUsageLater } from "@/server/features/analytics/usage-report-writes.ts";
import { deviceKind } from "@/util/features/analytics/user-agent.ts";
import { systemNow } from "@/util/shared/clock.ts";

const BODY_MAX_BYTES = 16_384;

const REFUSALS: Readonly<Record<"limited" | "unavailable", number>> = {
  limited: HTTP_STATUS.tooManyRequests,
  unavailable: HTTP_STATUS.serviceUnavailable,
};

function refused(status: number): Response {
  return new Response(null, { status });
}

function answered(answer: UsageAnswer): Response {
  return Response.json(answer, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request): Promise<Response> {
  if (!isFromThisSite(request)) {
    return refused(HTTP_STATUS.forbidden);
  }
  const user = await currentUser();
  if (user === undefined) {
    return refused(HTTP_STATUS.unauthorized);
  }
  const { headers } = request;
  const now = systemNow();
  const admission = await admitUsage(user.id, headers, now);
  if (admission === "limited" || admission === "unavailable") {
    return refused(REFUSALS[admission]);
  }
  const body = await readSmallJson(request, BODY_MAX_BYTES);
  if (body.kind === "too-large") {
    return refused(HTTP_STATUS.contentTooLarge);
  }
  const report = USAGE_REPORT.safeParse(
    body.kind === "read" ? body.value : undefined,
  );
  if (!report.success) {
    return refused(HTTP_STATUS.badRequest);
  }
  if (admission === "off") {
    return answered({ recording: false });
  }
  const device = deviceKind(headers.get("user-agent") ?? "");
  saveUsageLater({ user: user.id, device, now }, report.data);
  return answered({ recording: true });
}
