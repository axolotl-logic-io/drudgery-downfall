"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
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

// A missing or non-text name reads as an empty one, which the form refuses.
const NAME_FIELD = z.string().catch("");

type NameState = FormState<unknown, "invalid" | "error">;
type TimeZoneState = FormState<unknown, "invalid" | "error">;

const SAVED: TimeZoneState = { kind: "saved" };
const UNKNOWN: TimeZoneState = {
  kind: "invalid",
  message: ACCOUNT_COPY.timeZoneUnknown,
};

// Saves their name, trimmed, or says why the name won't do. It saves only
// the signed-in user's own name: the form names no user.
async function setNameAction(
  _state: NameState,
  formData: FormData,
): Promise<NameState> {
  return await refuseAppError(
    async (): Promise<NameState> => {
      const user = await requireUser();
      const check = checkUserName(NAME_FIELD.parse(formData.get("name")));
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
  );
}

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

export {
  setNameAction,
  setTimeZoneAction,
  signOutAction,
  signOutEverywhereAction,
};
