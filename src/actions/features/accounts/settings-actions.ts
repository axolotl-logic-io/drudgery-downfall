"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import {
  nameProblem,
  nameRefusal,
} from "@/actions/features/accounts/name-problem.ts";
import { recordAsker } from "@/actions/shared/record-asker.ts";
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
import { recordAction } from "@/server/features/analytics/record-action.ts";

type SettingState = FormState<unknown, "invalid" | "error">;

const SAVED: SettingState = { kind: "saved" };

async function setNameAction(
  _state: SettingState,
  formData: FormData,
): Promise<SettingState> {
  const t = await getTranslations();
  return await refuseAppError(
    () =>
      recordAction(
        "account.change-name",
        async (record): Promise<SettingState> => {
          const user = await requireUser();
          record.by(user.id);
          const check = checkUserName(textField(formData, "name"));
          if (check.kind !== "valid") {
            record.refused(nameRefusal(check));
            return {
              kind: "invalid",
              message: nameProblem(t, check),
            };
          }
          await saveUserName(user.id, check.name);
          return { kind: "saved" };
        },
      ),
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
    () =>
      recordAction(
        "account.change-time-zone",
        async (record): Promise<SettingState> => {
          const user = await requireUser();
          record.by(user.id);
          const timeZone = TIME_ZONE.safeParse(formData.get("timeZone"));
          if (
            !timeZone.success ||
            (await saveTimeZone(user.id, timeZone.data)) === "missing"
          ) {
            record.refused("invalid-input");
            return { kind: "invalid", message: t("account.timeZoneUnknown") };
          }
          return SAVED;
        },
      ),
    (message) => ({ kind: "error", message }),
    t("account.timeZoneFailed"),
  );
}

async function signOutAction(): Promise<never> {
  return await recordAction(
    "account.sign-out",
    async (record): Promise<never> => {
      await recordAsker(record);
      await signOutHere();
      record.saved();
      return redirect(SIGN_IN_PATH);
    },
  );
}

async function signOutEverywhereAction(): Promise<string> {
  const t = await getTranslations();
  const progress = { isUserKnown: false };
  try {
    return await recordAction(
      "account.sign-out-everywhere",
      async (record): Promise<never> => {
        const user = await requireUser();
        progress.isUserKnown = true;
        record.by(user.id);
        try {
          await endEverySession(user.id);
        } catch (error) {
          await signOutHere();
          throw error;
        }
        await forgetSession();
        record.saved();
        return redirect(SIGN_IN_PATH);
      },
    );
  } catch (error) {
    // Once this browser is signed out, there is no form left to show a message.
    if (progress.isUserKnown) {
      throw error;
    }
    return await refuseAppError(
      () => Promise.reject<string>(error),
      (message) => message,
      t("account.signOutFailed"),
    );
  }
}

export {
  setNameAction,
  setTimeZoneAction,
  signOutAction,
  signOutEverywhereAction,
};
