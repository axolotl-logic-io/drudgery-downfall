import { SKIRMISH_CODE } from "@/domain/features/skirmishes/skirmish.ts";
import { browserRefusal } from "@/server/features/accounts/browser-access.ts";
import { readSkirmish } from "@/server/features/skirmishes/skirmish-reads.ts";
import { privateJson } from "@/shared/private-json.ts";

export async function GET(
  _request: Request,
  { params }: RouteContext<"/api/skirmishes/[code]">,
): Promise<Response> {
  const code = SKIRMISH_CODE.safeParse((await params).code).data;
  const skirmish = code && (await readSkirmish(code));
  return skirmish === undefined ? browserRefusal("not-found") : privateJson(skirmish);
}
