import { answerCli, cliProblem } from "@/server/features/cli/cli-access.ts";
import type { CliPermission } from "@/server/features/cli/cli-permissions.ts";
import type {
  ExportRefusal,
  ExportRequest,
} from "@/server/shared/export/export-download.ts";
import {
  EXPORT_USERS_ALL,
  EXPORT_USERS_PARAMETER,
} from "@/shared/constants/export-file.ts";

interface CliExport {
  /** What someone needs to export their own rows. */
  readonly own: CliPermission;
  /** What an admin needs to export everyone's rows. */
  readonly all: CliPermission;
  readonly start: (
    request: ExportRequest & { readonly headers: Headers },
  ) => Promise<Response | ExportRefusal>;
}

/** Answers a request to download an account's own rows, or everyone's. */
function answerCliExport(
  request: Request,
  { own, all, start }: CliExport,
): Promise<Response> {
  const { headers, url } = request;
  const isEveryone =
    new URL(url).searchParams.get(EXPORT_USERS_PARAMETER) === EXPORT_USERS_ALL;
  return answerCli(request, isEveryone ? all : own, async (user, now) => {
    const answer = await start({ user: user.id, isEveryone, headers, now });
    if (typeof answer !== "string") {
      return answer;
    }
    return cliProblem(answer === "refused" ? "admins-only" : answer);
  });
}

export { answerCliExport };
