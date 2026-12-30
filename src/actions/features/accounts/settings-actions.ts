"use server";

import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { nameProblem, nameRefusal } from "@/actions/features/accounts/name-problem.ts";
import { refuseAppError } from "@/actions/shared/refuse-app-error.ts";
import {
  type InvalidInput,
  type UserAction,
  userFormAction,
} from "@/actions/shared/user-action.ts";
import { TIME_ZONE } from "@/domain/features/accounts/time-zone.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import type { Translate } from "@/i18n/translate.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { forgetSession, signOutHere } from "@/server/features/accounts/sessions.ts";
import { checkUserName } from "@/server/features/accounts/user-name.ts";
import {
  endEverySession,
  saveTimeZone,
  saveUserName,
} from "@/server/features/accounts/user-writes.ts";
import { recordAction } from "@/server/features/analytics/record-action.ts";
import { SIGN_IN_PATH } from "@/shared/constants/routes.ts";

const NAME_FORM = z.object({ name: z.string().default("") });
const TIME_ZONE_FORM = z.object({ timeZone: TIME_ZONE });

const setName: UserAction<FormData> = userFormAction(
  { name: "account.change-name", schema: NAME_FORM, failed: "account.nameFailed" },
  async ({ t, user, refuse }, form) => {
    const check = checkUserName(form.name);
    if (check.kind !== "valid") {
      return refuse(nameRefusal(check), nameProblem(t, check), "name");
    }
    await saveUserName(user.id, check.name);
    return { kind: "saved" };
  },
);

async function setNameAction(_previous: FormState, form: FormData): Promise<FormState> {
  return await setName(form);
}

const setTimeZone: UserAction<FormData> = userFormAction(
  {
    name: "account.change-time-zone",
    schema: TIME_ZONE_FORM,
    failed: "account.timeZoneFailed",
    invalid: (t: Translate): InvalidInput => ({
      text: t("account.timeZoneUnknown"),
      reason: "invalid-input",
      field: "timeZone",
    }),
  },
  async ({ t, user, refuse }, { timeZone }) => {
    if ((await saveTimeZone(user.id, timeZone)).kind === "missing") {
      return refuse("invalid-input", t("account.timeZoneUnknown"), "timeZone");
    }
    return { kind: "saved" };
  },
);

async function setTimeZoneAction(_previous: FormState, form: FormData): Promise<FormState> {
  return await setTimeZone(form);
}

async function signOutAction(): Promise<never> {
  return await recordAction("account.sign-out", async (record): Promise<never> => {
    const user = await signOutHere();
    if (user !== undefined) {
      record.by(user);
    }
    record.saved();
    return redirect(SIGN_IN_PATH);
  });
}

async function signOutEverywhereAction(): Promise<string> {
  const t = await getTranslations();
  const progress = { isUserKnown: false };
  try {
    return await recordAction("account.sign-out-everywhere", async (record): Promise<never> => {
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
    });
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

export { setNameAction, setTimeZoneAction, signOutAction, signOutEverywhereAction };
