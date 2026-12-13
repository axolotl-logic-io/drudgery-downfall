import { HTTP_STATUS } from "@/http-status.ts";
import { parseUserId } from "@/ids.ts";
import { readSharedTimer } from "@/timer/current-timer-reads.ts";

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
