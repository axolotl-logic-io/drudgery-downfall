import { answerCli, cliAnswer } from "@/server/features/cli/cli-access.ts";

export function GET(request: Request): Promise<Response> {
  return answerCli(
    request,
    undefined,
    ({ name, email, isAdmin, permissions }) =>
      Promise.resolve(cliAnswer({ name, email, isAdmin, permissions })),
  );
}
