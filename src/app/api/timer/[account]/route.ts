import { USER_ID } from "@/domain/shared/ids.ts";
import { browserRefusal } from "@/server/features/accounts/browser-access.ts";
import { readSharedTimer } from "@/server/features/timer/current-timer-reads.ts";
import { privateJson } from "@/shared/private-json.ts";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/timer/[account]">,
): Promise<Response> {
  const account = USER_ID.safeParse((await params).account).data;
  return account === undefined
    ? browserRefusal("not-found")
    : privateJson(await readSharedTimer(account));
}
