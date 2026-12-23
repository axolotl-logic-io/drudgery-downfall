"use client";

import { type JSX, useEffect, useRef } from "react";
import { setTimeZoneAction } from "@/actions/features/accounts/settings-actions.ts";
import { Button } from "@/components/base/button.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TimeZoneField } from "@/components/features/accounts/time-zone-field.tsx";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

type TimeZoneState = FormState<unknown, "invalid" | "error">;

const IDLE: TimeZoneState = { kind: "idle" };

function saveFailed(): TimeZoneState {
  return { kind: "error", message: ACCOUNT_COPY.timeZoneFailed };
}

// The form that changes the time zone whose midnight starts the user's
// days. It opens at the saved time zone, and says when it saved. The notice
// comes from an effect because the form sends the Server Action itself, so
// that it also works without scripts.
function TimeZoneForm({
  saved,
  choices,
}: {
  readonly saved: string;
  readonly choices: readonly string[];
}): JSX.Element {
  const { state, form, busy } = useFormAction(
    setTimeZoneAction,
    IDLE,
    saveFailed,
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
      notify(ACCOUNT_COPY.timeZoneSaved);
    }
  }, [notify, busy, state]);
  return (
    <Stack as="form" {...form} gap={3}>
      <TimeZoneField choices={choices} saved={saved} error={error} />
      {state.kind === "error" && <Alert>{state.message}</Alert>}
      <div className="flex flex-wrap items-center gap-3">
        <Button busy={busy} type="submit">
          {ACCOUNT_COPY.saveTimeZone}
        </Button>
        {state.kind === "saved" && (
          <noscript>{ACCOUNT_COPY.timeZoneSaved}</noscript>
        )}
      </div>
    </Stack>
  );
}

export { TimeZoneForm };
