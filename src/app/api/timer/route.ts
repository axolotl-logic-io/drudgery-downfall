import { answerBrowser } from "@/server/features/accounts/browser-access.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import { privateJson } from "@/shared/private-json.ts";

export function GET(): Promise<Response> {
  return answerBrowser(async ({ id }) =>
    privateJson({ account: id, timer: await readCurrentTimer(id) }),
  );
}
