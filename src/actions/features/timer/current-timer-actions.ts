"use server";

import { z } from "zod";
import { type UserAction, userAction } from "@/actions/shared/user-action.ts";
import type { SavedTimer } from "@/domain/features/timer/current-timer.ts";
import { DURATIONS } from "@/domain/features/timer/schedule.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { USER_ID } from "@/domain/shared/ids.ts";
import {
  startCurrentTimer,
  stopCurrentTimer,
} from "@/server/features/timer/current-timer-writes.ts";

const START = z.object({ account: USER_ID, durations: DURATIONS });
const STOP = z.object({ account: USER_ID, revision: z.number().int() });

// A page can still be open for an account that has signed out since, so these
// check that the timer belongs to the account that is signed in now.
const startCurrentTimerAction: UserAction<
  z.infer<typeof START>,
  ActionResult<SavedTimer>
> = userAction(
  {
    name: "timer.start",
    schema: START,
    failed: "timer.startFailed",
    signedOut: "timer.startFailed",
  },
  async ({ t, user, refuse }, { account, durations }) => {
    if (user.id !== account) {
      return refuse("other-account", t("timer.startFailed"));
    }
    const result = await startCurrentTimer(account, durations);
    return result.kind === "saved" ? result : refuse("unavailable", t("timer.followsFight"));
  },
);

const stopCurrentTimerAction: UserAction<
  z.infer<typeof STOP>,
  ActionResult<SavedTimer>
> = userAction(
  {
    name: "timer.stop",
    schema: STOP,
    failed: "timer.stopFailed",
    signedOut: "timer.stopFailed",
  },
  async ({ t, user, refuse }, { account, revision }) => {
    if (user.id !== account) {
      return refuse("other-account", t("timer.stopFailed"));
    }
    const result = await stopCurrentTimer(account, revision);
    return result.kind === "saved" ? result : refuse("unavailable", t("timer.followsFight"));
  },
);

export { startCurrentTimerAction, stopCurrentTimerAction };
