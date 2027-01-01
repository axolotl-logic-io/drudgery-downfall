import { answerBrowser } from "@/server/features/accounts/browser-access.ts";
import { readCurrentTimer } from "@/server/features/timer/current-timer-reads.ts";
import { readFightTimer } from "@/server/features/timer/fight-timer-reads.ts";
import { privateJson } from "@/shared/private-json.ts";

export function GET(): Promise<Response> {
  return answerBrowser(async ({ id }) => {
    const [timer, fight] = await Promise.all([readCurrentTimer(id), readFightTimer(id)]);
    return privateJson({ account: id, timer, fight });
  });
}
