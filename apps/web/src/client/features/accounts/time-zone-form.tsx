"use client";

import { type JSX, useEffect, useRef } from "react";
import { setTimeZoneAction } from "@/actions/accounts/settings.ts";
import { TimeZoneField } from "@/client/shared/time-zone-field.tsx";
import { Button } from "@/components/ui/button.tsx";
import { Alert } from "@/components/ui/form-message.tsx";
import { useNotification } from "@/components/ui/use-notification.ts";
import { useFormAction } from "@/components/use-form-action.ts";
import type { SetTimeZoneState } from "@/shared/contracts/accounts/set-time-zone-state.ts";
import { ACCOUNT_COPY } from "@/ui/copy/account.ts";

const IDLE: SetTimeZoneState = { kind: "idle" };

// The form that changes the time zone whose midnight starts the user's
// quest days. It opens at the saved time zone, and says when it saved.
export function TimeZoneForm({
  saved,
  choices,
}: {
  readonly saved: string;
  readonly choices: readonly string[];
}): JSX.Element {
  const { state, nativeAction, submit, pending, problem } = useFormAction(
    setTimeZoneAction,
    IDLE,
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
    <form
      action={nativeAction}
      onSubmit={submit}
      className="flex flex-col gap-3"
    >
      <TimeZoneField choices={choices} saved={saved} error={error} />
      <div className="flex flex-wrap items-center gap-3">
        <Button aria-busy={pending} disabled={pending} type="submit">
          {ACCOUNT_COPY.saveTimeZone}
        </Button>
        {state.kind === "saved" && (
          <noscript>{ACCOUNT_COPY.timeZoneSaved}</noscript>
        )}
        {problem !== undefined && <Alert>{problem}</Alert>}
      </div>
    </form>
  );
}
