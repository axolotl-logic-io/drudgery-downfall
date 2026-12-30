import { answerBrowser, browserAnswer } from "@/server/features/accounts/browser-access.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";

export function GET(): Promise<Response> {
  return answerBrowser(async ({ id }) =>
    browserAnswer({ account: id, timer: await readCurrentTimer(id) }),
  );
}
