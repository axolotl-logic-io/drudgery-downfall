"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth/current-user.ts";
import { signOutHere } from "@/server/auth/sessions.ts";
import {
  endEverySession,
  saveTimeZone,
} from "@/server/writes/accounts/users-store.ts";
import type { SetTimeZoneState } from "@/shared/contracts/accounts/set-time-zone-state.ts";
import { TIME_ZONE } from "@/shared/domain/accounts/time-zone.ts";
import { SIGN_IN_PATH } from "@/shared/domain/routes.ts";
import { ACCOUNT_COPY } from "@/shared/presentation/copy/account.ts";

const SAVED: SetTimeZoneState = { kind: "saved" };
const UNKNOWN: SetTimeZoneState = {
  kind: "invalid",
  message: ACCOUNT_COPY.timeZoneUnknown,
};

// Saves the time zone whose midnight starts the signed-in user's quest
// days, and those of the quests they own. The form names no user.
async function setTimeZoneAction(
  _state: SetTimeZoneState,
  formData: FormData,
): Promise<SetTimeZoneState> {
  const user = await requireUser();
  const timeZone = TIME_ZONE.safeParse(formData.get("timeZone"));
  if (!(timeZone.success && (await saveTimeZone(user.id, timeZone.data)))) {
    return UNKNOWN;
  }
  return SAVED;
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
  } finally {
    await signOutHere();
  }
  return redirect(SIGN_IN_PATH);
}

export { setTimeZoneAction, signOutAction, signOutEverywhereAction };
