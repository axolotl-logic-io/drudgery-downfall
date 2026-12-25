"use server";

import { redirect } from "next/navigation";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { textField } from "@/actions/shared/text-field.ts";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";
import { ACCOUNT_COPY, nameProblem } from "@/copy/features/accounts/account.ts";
import { TIME_ZONE } from "@/domain/features/accounts/time-zone.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import {
  forgetSession,
  signOutHere,
} from "@/server/features/accounts/sessions.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import {
  endEverySession,
  saveTimeZone,
  saveUserName,
} from "@/server/features/accounts/user-writes.ts";

type SettingState = FormState<unknown, "invalid" | "error">;

const SAVED: SettingState = { kind: "saved" };
const UNKNOWN: SettingState = {
  kind: "invalid",
  message: ACCOUNT_COPY.timeZoneUnknown,
};

// Saves their name, trimmed, or says why the name won't do. It saves only
// the signed-in user's own name: the form names no user.
async function setNameAction(
  _state: SettingState,
  formData: FormData,
): Promise<SettingState> {
  return await refuseAppError(
    async (): Promise<SettingState> => {
      const user = await requireUser();
      const check = checkUserName(textField(formData, "name"));
      if (check.kind !== "valid") {
        return {
          kind: "invalid",
          message: nameProblem(check) ?? ACCOUNT_COPY.nameRequired,
        };
      }
      await saveUserName(user.id, check.name);
      return { kind: "saved" };
    },
    (message) => ({ kind: "error", message }),
    ACCOUNT_COPY.nameFailed,
  );
}

// Saves the time zone whose midnight starts the signed-in user's
// days, and those of the grimoires they own. The form names no user.
async function setTimeZoneAction(
  _state: SettingState,
  formData: FormData,
): Promise<SettingState> {
  return await refuseAppError(
    async (): Promise<SettingState> => {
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
    ACCOUNT_COPY.timeZoneFailed,
  );
}

// Signs this browser out, keeping other sessions and sign-in links valid.
async function signOutAction(): Promise<never> {
  await signOutHere();
  return redirect(SIGN_IN_PATH);
}

// Ends every session and invalidates existing sign-in links for this user.
async function signOutEverywhereAction(): Promise<string> {
  const user = await refuseAppError(
    requireUser,
    (message) => message,
    ACCOUNT_COPY.signOutFailed,
  );
  if (typeof user === "string") {
    return user;
  }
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

export {
  setNameAction,
  setTimeZoneAction,
  signOutAction,
  signOutEverywhereAction,
};
