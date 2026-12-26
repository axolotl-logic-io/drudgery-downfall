import { HTTP_STATUS } from "@/server/constants/http-status.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";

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
