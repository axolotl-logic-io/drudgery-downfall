import { USAGE_REPORT, type UsageAnswer } from "@/domain/features/analytics/usage-report.ts";
import { answerThisSite, browserAnswer } from "@/server/features/accounts/browser-access.ts";
import { readSmallJson } from "@/server/features/analytics/small-json.ts";
import { admitUsage } from "@/server/features/analytics/usage-admission.ts";
import { saveUsageLater } from "@/server/features/analytics/usage-report-writes.ts";
import { deviceKind } from "@/shared/features/analytics/user-agent.ts";

const BODY_MAX_BYTES = 16_384;

const NOT_RECORDING: UsageAnswer = { recording: false };
const RECORDING: UsageAnswer = { recording: true };

export function POST(request: Request): Promise<Response> {
  return answerThisSite(request, async ({ id }, now) => {
    const { headers } = request;
    const admission = await admitUsage(id, headers, now);
    if (admission === "limited") {
      return "limited";
    }
    if (admission === "unavailable") {
      return "busy";
    }
    const body = await readSmallJson(request, BODY_MAX_BYTES);
    if (body.kind === "too-large") {
      return "too-large";
    }
    const report = USAGE_REPORT.safeParse(body.kind === "read" ? body.value : undefined);
    if (!report.success) {
      return "invalid";
    }
    if (admission === "off") {
      return browserAnswer(NOT_RECORDING);
    }
    const device = deviceKind(headers.get("user-agent") ?? "");
    saveUsageLater({ user: id, device, now }, report.data);
    return browserAnswer(RECORDING);
  });
}
