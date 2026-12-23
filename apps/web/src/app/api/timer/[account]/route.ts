import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { readSharedTimer } from "@/server/features/timer/current-timer-reads.ts";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/timer/[account]">,
): Promise<Response> {
  const account = USER_ID.safeParse((await params).account).data;
  if (account === undefined) {
    return new Response(null, { status: HTTP_STATUS.notFound });
  }
  return Response.json(await readSharedTimer(account), {
    headers: { "Cache-Control": "no-store" },
  });
}
