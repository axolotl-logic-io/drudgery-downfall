"use client";

import { useTranslations } from "next-intl";
import { type JSX, useEffect, useRef } from "react";
import { setTimeZoneAction } from "@/actions/features/accounts/settings-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TimeZoneField } from "@/components/features/accounts/time-zone-field.tsx";
import type { FormState } from "@/domain/shared/form-state.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import type { Translate } from "@/i18n/translate.ts";

type TimeZoneState = FormState<unknown, "invalid" | "error">;

const IDLE: TimeZoneState = { kind: "idle" };

function saveFailed(t: Translate): TimeZoneState {
  return { kind: "error", message: t("account.timeZoneFailed") };
}

function TimeZoneForm({
  saved,
  choices,
}: {
  readonly saved: string;
  readonly choices: readonly string[];
}): JSX.Element {
  const t = useTranslations();
  const { state, form, busy } = useFormAction(setTimeZoneAction, IDLE, () =>
    saveFailed(t),
  );
  const error: string | undefined =
    state.kind === "invalid" ? state.message : undefined;
  const notify = useNotification();
  const notifiedRef = useRef<TimeZoneState>(undefined);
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
      <TimeZoneField choices={choices} saved={saved} error={error} />
      {state.kind === "error" && <Alert>{state.message}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <Button busy={busy} type="submit">
          {t("account.saveTimeZone")}
        </Button>
        {state.kind === "saved" && (
          <noscript>{t("account.timeZoneSaved")}</noscript>
        )}
      </div>
    </Stack>
  );
}

export { TimeZoneForm };
