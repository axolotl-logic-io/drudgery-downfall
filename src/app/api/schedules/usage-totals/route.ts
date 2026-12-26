import { HTTP_STATUS } from "@/server/constants/http-status.ts";
import { keepUsageTotals } from "@/server/features/analytics/usage-totals-schedule.ts";

const SCHEDULE_EVENT = "com.vercel.schedule.v1beta";

// vercel.json makes this function private. If someone reaches it anyway, a call
// does only work that is due, and its answer says nothing about that work.
export async function POST(request: Request): Promise<Response> {
  if (request.headers.get("ce-type") !== SCHEDULE_EVENT) {
    return new Response(null, { status: HTTP_STATUS.notFound });
  }
  const result = await keepUsageTotals(new Date());
  return new Response(null, {
    status:
      result === "done"
        ? HTTP_STATUS.noContent
        : HTTP_STATUS.internalServerError,
  });
}
