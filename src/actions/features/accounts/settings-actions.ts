"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { nameProblem } from "@/actions/features/accounts/name-problem.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import { textField } from "@/actions/shared/text-field.ts";
import { SIGN_IN_PATH } from "@/constants/shared/routes.ts";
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

async function setNameAction(
  _state: SettingState,
  formData: FormData,
): Promise<SettingState> {
  const t = await getTranslations();
  return await refuseAppError(
    async (): Promise<SettingState> => {
      const user = await requireUser();
      const check = checkUserName(textField(formData, "name"));
      if (check.kind !== "valid") {
        return {
          kind: "invalid",
          message: nameProblem(t, check),
        };
      }
      await saveUserName(user.id, check.name);
      return { kind: "saved" };
    },
    (message) => ({ kind: "error", message }),
    t("account.nameFailed"),
  );
}

async function setTimeZoneAction(
  _state: SettingState,
  formData: FormData,
): Promise<SettingState> {
  const t = await getTranslations();
  return await refuseAppError(
    async (): Promise<SettingState> => {
      const user = await requireUser();
      const timeZone = TIME_ZONE.safeParse(formData.get("timeZone"));
      if (
        !timeZone.success ||
        (await saveTimeZone(user.id, timeZone.data)) === "missing"
      ) {
        return { kind: "invalid", message: t("account.timeZoneUnknown") };
      }
      return SAVED;
    },
    (message) => ({ kind: "error", message }),
    t("account.timeZoneFailed"),
  );
}

async function signOutAction(): Promise<never> {
  await signOutHere();
  return redirect(SIGN_IN_PATH);
}

async function signOutEverywhereAction(): Promise<string> {
  const t = await getTranslations();
  const user = await refuseAppError(
    requireUser,
    (message) => message,
    t("account.signOutFailed"),
  );
  if (typeof user === "string") {
    return user;
  }
  try {
    await endEverySession(user.id);
  } catch (error) {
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
