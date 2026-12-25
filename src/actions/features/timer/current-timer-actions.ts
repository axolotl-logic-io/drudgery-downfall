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
import {
  startCurrentTimer,
  stopCurrentTimer,
} from "@/server/features/timer/current-timer-writes.ts";

const START = z.object({ account: USER_ID, durations: DURATIONS });
const STOP = z.object({ account: USER_ID, revision: z.number().int() });

interface SavedTimer extends SavedAction {
  readonly timer: CurrentTimer;
}

// Starts a timer, unless another account has signed in since the page opened.
async function startCurrentTimerAction(
  request: unknown,
): Promise<ActionResult<SavedTimer>> {
  const input = START.safeParse(request).data;
  if (input === undefined) {
    return { kind: "problem", text: TIMER_COPY.startFailed };
  }
  return await refuseAppError(
    async (): Promise<ActionResult<SavedTimer>> => {
      const user = await currentUser();
      if (user?.id !== input.account) {
        return { kind: "problem", text: TIMER_COPY.startFailed };
      }
      const timer = await startCurrentTimer(user.id, input.durations);
      return { kind: "saved", timer };
    },
    (text) => ({ kind: "problem", text }),
    TIMER_COPY.startFailed,
  );
}

// Stops the timer the page shows, unless another account has signed in since
// the page opened.
async function stopCurrentTimerAction(
  request: unknown,
): Promise<ActionResult<SavedTimer>> {
  const input = STOP.safeParse(request).data;
  if (input === undefined) {
    return { kind: "problem", text: TIMER_COPY.stopFailed };
  }
  return await refuseAppError(
    async (): Promise<ActionResult<SavedTimer>> => {
      const user = await currentUser();
      if (user?.id !== input.account) {
        return { kind: "problem", text: TIMER_COPY.stopFailed };
      }
      const timer = await stopCurrentTimer(user.id, input.revision);
      return { kind: "saved", timer };
    },
    (text) => ({ kind: "problem", text }),
    TIMER_COPY.stopFailed,
  );
}

export { startCurrentTimerAction, stopCurrentTimerAction };
