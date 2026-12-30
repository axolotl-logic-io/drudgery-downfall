import { z } from "zod";
import { readErrorGroup } from "@/server/features/analytics/error-group-reads.ts";
import { answerCli } from "@/server/features/cli/cli-access.ts";
import { READ_ALL_ANALYTICS } from "@/shared/constants/cli.ts";
import { privateJson } from "@/shared/private-json.ts";

const GROUP_ID = z.guid();

export function GET(
  request: Request,
  { params }: RouteContext<"/api/cli/analytics/errors/[groupId]">,
): Promise<Response> {
  return answerCli(request, READ_ALL_ANALYTICS, async () => {
    const id = GROUP_ID.safeParse((await params).groupId).data;
    const group = id === undefined ? undefined : await readErrorGroup(id);
    return group === undefined ? "not-found" : privateJson(group);
  });
}
