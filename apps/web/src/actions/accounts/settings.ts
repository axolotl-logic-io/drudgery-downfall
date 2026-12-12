"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { TIME_ZONE } from "@/accounts/time-zone.ts";
import { endEverySession, saveTimeZone } from "@/accounts/users-store.ts";
import { requireUser } from "@/auth/current-user.ts";
import { SESSION_COOKIE_NAME } from "@/auth/session-token.ts";
import { SIGN_IN_PATH } from "@/routes.ts";
import type { SetTimeZoneState } from "@/shared/contracts/accounts/set-time-zone-state.ts";
import { ACCOUNT_COPY } from "@/ui/copy/account.ts";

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
  (await cookies()).delete(SESSION_COOKIE_NAME);
  return redirect(SIGN_IN_PATH);
}

// Ends every session and invalidates existing sign-in links for this user.
async function signOutEverywhereAction(): Promise<never> {
  const user = await requireUser();
  try {
    await endEverySession(user.id);
  } finally {
    (await cookies()).delete(SESSION_COOKIE_NAME);
  }
  return redirect(SIGN_IN_PATH);
}

export { setTimeZoneAction, signOutAction, signOutEverywhereAction };
