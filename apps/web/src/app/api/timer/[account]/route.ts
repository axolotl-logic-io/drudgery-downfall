import { readSharedTimer } from "@/server/db/features/timer/current-timer-reads.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";
import { parseUserId } from "@/shared/text/ids.ts";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/timer/[account]">,
): Promise<Response> {
  const account = parseUserId((await params).account);
  if (account === undefined) {
    return new Response(null, { status: HTTP_STATUS.notFound });
  }
  return Response.json(await readSharedTimer(account), {
    headers: { "Cache-Control": "no-store" },
  });
}
