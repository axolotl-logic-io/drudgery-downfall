import { answerCli } from "@/server/features/cli/cli-access.ts";
import { privateJson } from "@/shared/private-json.ts";

export function GET(request: Request): Promise<Response> {
  return answerCli(request, undefined, ({ name, email, isAdmin, permissions }) =>
    Promise.resolve(privateJson({ name, email, isAdmin, permissions })),
  );
}
