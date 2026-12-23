"use client";

import { type JSX, useEffect, useRef } from "react";
import { setTimeZoneAction } from "@/actions/features/accounts/settings.ts";
import { Button } from "@/components/base/button.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TimeZoneField } from "@/components/features/accounts/time-zone-field.tsx";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { SetTimeZoneState } from "@/domain/features/accounts/set-time-zone-state.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";

const IDLE: SetTimeZoneState = { kind: "idle" };

function saveFailed(): SetTimeZoneState {
  return { kind: "invalid", message: PASSAGES_COPY.saveFailed };
}

// The form that changes the time zone whose midnight starts the user's
// quest days. It opens at the saved time zone, and says when it saved.
export function TimeZoneForm({
  saved,
  choices,
}: {
  readonly saved: string;
  readonly choices: readonly string[];
}): JSX.Element {
  const { state, form, pending } = useFormAction(
    setTimeZoneAction,
    IDLE,
    saveFailed,
  );
  let error: string | undefined;
  if (state.kind === "invalid") {
    error = state.message;
  }
  const notify = useNotification();
  const notifiedRef = useRef<SetTimeZoneState>(undefined);
  useEffect(() => {
    if (pending) {
      notifiedRef.current = undefined;
      notify(undefined);
    } else if (state.kind === "saved" && notifiedRef.current !== state) {
      notifiedRef.current = state;
      notify(ACCOUNT_COPY.timeZoneSaved);
    }
  }, [notify, pending, state]);
  return (
    <Stack as="form" {...form} gap={3}>
      <TimeZoneField choices={choices} saved={saved} error={error} />
      <div className="flex flex-wrap items-center gap-3">
        <Button busy={pending} disabled={pending} type="submit">
          {ACCOUNT_COPY.saveTimeZone}
        </Button>
        {state.kind === "saved" && (
          <noscript>{ACCOUNT_COPY.timeZoneSaved}</noscript>
        )}
      </div>
    </Stack>
  );
}
