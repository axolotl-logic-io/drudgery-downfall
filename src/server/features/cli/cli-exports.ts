import { answerCli, cliProblem } from "@/server/features/cli/cli-access.ts";
import type { CliPermission } from "@/server/features/cli/cli-permissions.ts";
import type { ExportRefusal, ExportRequest } from "@/server/shared/export/export-download.ts";
import { isForEveryone } from "@/server/shared/export/export-users.ts";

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
function answerCliExport(request: Request, { own, all, start }: CliExport): Promise<Response> {
  const { headers } = request;
  const isEveryone = isForEveryone(request);
  return answerCli(request, isEveryone ? all : own, async (user, now) => {
    const answer = await start({ user: user.id, isEveryone, headers, now });
    if (typeof answer !== "string") {
      return answer;
    }
    return cliProblem(answer === "refused" ? "admins-only" : answer);
  });
}

export { answerCliExport };
