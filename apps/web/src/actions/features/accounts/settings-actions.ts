"use server";

import { redirect } from "next/navigation";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { TIME_ZONE } from "@/domain/features/accounts/time-zone.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  forgetSession,
  signOutHere,
} from "@/server/features/accounts/sessions.ts";
import {
  endEverySession,
  saveTimeZone,
} from "@/server/features/accounts/user-writes.ts";

type TimeZoneState = FormState<unknown, "invalid" | "error">;

const SAVED: TimeZoneState = { kind: "saved" };
const UNKNOWN: TimeZoneState = {
  kind: "invalid",
  message: ACCOUNT_COPY.timeZoneUnknown,
};

// Saves the time zone whose midnight starts the signed-in user's
// days, and those of the grimoires they own. The form names no user.
async function setTimeZoneAction(
  _state: TimeZoneState,
  formData: FormData,
): Promise<TimeZoneState> {
  return await refuseAppError(
    async (): Promise<TimeZoneState> => {
      const user = await requireUser();
      const timeZone = TIME_ZONE.safeParse(formData.get("timeZone"));
      if (
        !timeZone.success ||
        (await saveTimeZone(user.id, timeZone.data)) === "missing"
      ) {
        return UNKNOWN;
      }
      return SAVED;
    },
    (message) => ({ kind: "error", message }),
  );
}

// Signs this browser out, keeping other sessions and sign-in links valid.
async function signOutAction(): Promise<never> {
  await signOutHere();
  return redirect(SIGN_IN_PATH);
}

// Ends every session and invalidates existing sign-in links for this user.
async function signOutEverywhereAction(): Promise<never> {
  const user = await requireUser();
  try {
    await endEverySession(user.id);
  } catch (error) {
    // This browser signs out even when the others can't be.
    await signOutHere();
    throw error;
  }
  await forgetSession();
  return redirect(SIGN_IN_PATH);
}

export { setTimeZoneAction, signOutAction, signOutEverywhereAction };
