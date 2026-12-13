import { currentUser } from "@/auth/current-user.ts";
import { HTTP_STATUS } from "@/http-status.ts";
import { readCurrentTimer } from "@/timer/current-timer-reads.ts";

export async function GET(): Promise<Response> {
  const user = await currentUser();
  if (user === undefined) {
    return new Response(null, { status: HTTP_STATUS.unauthorized });
  }
  const timer = await readCurrentTimer(user.id);
  return Response.json(
    { account: user.id, timer },
    {
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
