import { keepUsageTotals } from "@/server/features/analytics/usage-totals-schedule.ts";
import { deleteEndedCliTokens } from "@/server/features/cli/cli-cleanup-writes.ts";
import { systemNow } from "@/shared/clock.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";

const SCHEDULE_EVENT = "com.vercel.schedule.v1beta";

// vercel.json makes this function private. If someone reaches it anyway, a call
// does only work that is due, and its answer says nothing about that work.
export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("ce-type") !== SCHEDULE_EVENT) {
    return new Response(null, { status: HTTP_STATUS.notFound });
  }
  const now = systemNow();
  const results = [await deleteEndedCliTokens(now), await keepUsageTotals(now)];
  return new Response(null, {
    status: results.includes("failed") ? HTTP_STATUS.internalServerError : HTTP_STATUS.noContent,
  });
}
