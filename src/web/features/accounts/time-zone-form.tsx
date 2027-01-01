"use client";

import { useTranslations } from "next-intl";
import { type JSX, useEffect, useRef } from "react";
import { setTimeZoneAction } from "@/actions/features/accounts/settings-actions.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import type { Translate } from "@/i18n/translate.ts";
import { Button } from "@/web/base/button.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { TimeZoneField } from "@/web/features/accounts/time-zone-field.tsx";
import { fieldProblemOf, formProblemOf } from "@/web/shared/form-problems.ts";
import { useFormAction } from "@/web/shared/use-form-action.ts";
import { useNotification } from "@/web/shared/use-notification.ts";

const IDLE: FormState = { kind: "idle" };

function saveFailed(t: Translate): FormState {
  return { kind: "problem", text: t("account.timeZoneFailed") };
}

function TimeZoneForm({
  saved,
  choices,
}: {
  readonly saved: string;
  readonly choices: readonly string[];
}): JSX.Element {
  const t = useTranslations();
  const { state, form, busy, formProblem } = useFormAction(
    setTimeZoneAction,
    IDLE,
    () => saveFailed(t),
    formProblemOf,
  );
  const notify = useNotification();
  const notifiedRef = useRef<FormState>(undefined);
  useEffect(() => {
    if (busy) {
      notifiedRef.current = undefined;
      notify(undefined);
    } else if (state.kind === "saved" && notifiedRef.current !== state) {
      notifiedRef.current = state;
      notify(t("account.timeZoneSaved"));
    }
  }, [notify, busy, state, t]);
  return (
    <Stack as="form" {...form} gap={3}>
      <TimeZoneField choices={choices} saved={saved} error={fieldProblemOf(state)} />
      {formProblem !== undefined && <Alert>{formProblem}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <Button busy={busy} type="submit">
          {t("account.saveTimeZone")}
        </Button>
        {state.kind === "saved" && <noscript>{t("account.timeZoneSaved")}</noscript>}
      </div>
    </Stack>
  );
}

export { TimeZoneForm };
