"use server";

import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import { DURATIONS } from "@/domain/features/timer/schedule.ts";
import type {
  ActionResult,
  SavedAction,
} from "@/domain/shared/action-result.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import { startCurrentTimer } from "@/server/features/timer/current-timer-writes.ts";

const START = z.object({
  account: USER_ID,
  durations: DURATIONS,
  global: z.boolean(),
});

interface StartedTimer extends SavedAction {
  readonly timer: CurrentTimer;
}

// Starts a timer, unless another account has signed in since the page opened.
async function startCurrentTimerAction(
  request: unknown,
): Promise<ActionResult<StartedTimer>> {
  const user = await currentUser();
  const input = START.safeParse(request).data;
  if (input === undefined || user?.id !== input.account) {
    return { kind: "problem", text: TIMER_COPY.startFailed };
  }
  return await refuseAppError(
    async (): Promise<ActionResult<StartedTimer>> => {
      const timer = await startCurrentTimer(
        user.id,
        input.durations,
        input.global,
      );
      if (timer === undefined) {
        return { kind: "problem", text: TIMER_COPY.startFailed };
      }
      return { kind: "saved", timer };
    },
    (text) => ({ kind: "problem", text }),
  );
}

export { startCurrentTimerAction };
