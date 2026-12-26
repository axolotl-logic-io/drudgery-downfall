"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { refuseInput } from "@/actions/shared/refuse-input.ts";
import type { CurrentTimer } from "@/domain/features/timer/current-timer.ts";
import { DURATIONS } from "@/domain/features/timer/schedule.ts";
import type {
  ActionResult,
  SavedAction,
} from "@/domain/shared/action-result.ts";
import { USER_ID, type UserId } from "@/domain/shared/ids.ts";
import { currentUser } from "@/server/features/accounts/current-user.ts";
import {
  type ActionRecord,
  recordAction,
} from "@/server/features/analytics/record-action.ts";
import {
  startCurrentTimer,
  stopCurrentTimer,
} from "@/server/features/timer/current-timer-writes.ts";

const START = z.object({ account: USER_ID, durations: DURATIONS });
const STOP = z.object({ account: USER_ID, revision: z.number().int() });

interface SavedTimer extends SavedAction {
  readonly timer: CurrentTimer;
}

// A page can still be open for an account that has signed out since.
async function isSignedInAs(
  account: UserId,
  record: ActionRecord,
): Promise<boolean> {
  const user = await currentUser();
  if (user === undefined) {
    record.refused("signed-out");
    return false;
  }
  record.by(user.id);
  if (user.id !== account) {
    record.refused("other-account");
    return false;
  }
  return true;
}

async function startCurrentTimerAction(
  request: unknown,
): Promise<ActionResult<SavedTimer>> {
  const t = await getTranslations();
  const input = START.safeParse(request).data;
  if (input === undefined) {
    return await refuseInput("timer.start", t("timer.startFailed"));
  }
  return await refuseAppError(
    () =>
      recordAction(
        "timer.start",
        async (record): Promise<ActionResult<SavedTimer>> => {
          if (!(await isSignedInAs(input.account, record))) {
            return { kind: "problem", text: t("timer.startFailed") };
          }
          const timer = await startCurrentTimer(input.account, input.durations);
          return { kind: "saved", timer };
        },
      ),
    (text) => ({ kind: "problem", text }),
    t("timer.startFailed"),
  );
}

async function stopCurrentTimerAction(
  request: unknown,
): Promise<ActionResult<SavedTimer>> {
  const t = await getTranslations();
  const input = STOP.safeParse(request).data;
  if (input === undefined) {
    return await refuseInput("timer.stop", t("timer.stopFailed"));
  }
  return await refuseAppError(
    () =>
      recordAction(
        "timer.stop",
        async (record): Promise<ActionResult<SavedTimer>> => {
          if (!(await isSignedInAs(input.account, record))) {
            return { kind: "problem", text: t("timer.stopFailed") };
          }
          const timer = await stopCurrentTimer(input.account, input.revision);
          return { kind: "saved", timer };
        },
      ),
    (text) => ({ kind: "problem", text }),
    t("timer.stopFailed"),
  );
}

export { startCurrentTimerAction, stopCurrentTimerAction };
