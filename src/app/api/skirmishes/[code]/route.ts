import { z } from "zod";
import { SKIRMISH_CODE } from "@/domain/features/skirmishes/skirmish.ts";
import { browserRefusal } from "@/server/features/accounts/browser-access.ts";
import { readSkirmish } from "@/server/features/skirmishes/skirmish-reads.ts";
import { LOG_SINCE_PARAM } from "@/shared/features/skirmishes/skirmish-path.ts";
import { privateJson } from "@/shared/private-json.ts";

// An address with something else in its place gets the last lines.
const SINCE = z.coerce.number().int().nonnegative().optional().catch(undefined);

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/skirmishes/[code]">,
): Promise<Response> {
  const code = SKIRMISH_CODE.safeParse((await params).code).data;
  const { searchParams } = new URL(request.url);
  const since = SINCE.parse(searchParams.get(LOG_SINCE_PARAM) || undefined);
  const skirmish = code && (await readSkirmish(code, since));
  return skirmish === undefined ? browserRefusal("not-found") : privateJson(skirmish);
}
