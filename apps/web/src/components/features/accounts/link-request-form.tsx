"use client";

import { type JSX, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { TextField } from "@/components/base/field.tsx";
import { Alert, FormStatus } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import type { LinkRequestState } from "@/domain/features/accounts/link-request-state.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";

const IDLE: LinkRequestState = { kind: "idle" };

interface LinkRequestFormWords {
  readonly emailLabel: string;
  readonly send: string;
  readonly sending: string;
}

// The error the form's last answer found in field, if any.
function fieldError(state: LinkRequestState): string | undefined {
  if (state.kind === "invalid") {
    return state.message;
  }
  return undefined;
}

// The address to show again, on a page the action answered before hydration.
function emailToShow(state: LinkRequestState): string {
  if (state.kind === "idle") {
    return "";
  }
  return state.email;
}

function sendFailed(previous: LinkRequestState): LinkRequestState {
  return {
    kind: "error",
    message: LOGIN_COPY.sendFailed,
    email: emailToShow(previous),
  };
}

// What the status line says: that the request is on its way, then, once
// taken, to check their email.
function statusOf(
  state: LinkRequestState,
  isPending: boolean,
  sending: string,
): string {
  if (isPending) {
    return sending;
  }
  if (state.kind === "sent") {
    return state.message;
  }
  return "";
}

// An email-only request form for signing in or signing up. The button keeps
// focus while the request runs, so nothing moves someone who is by then
// correcting the address.
function LinkRequestForm({
  action,
  words,
}: {
  readonly action: (
    state: LinkRequestState,
    formData: FormData,
  ) => Promise<LinkRequestState>;
  readonly words: LinkRequestFormWords;
}): JSX.Element {
  const { state, form, busy } = useFormAction(action, IDLE, sendFailed);
  const [edited, setEdited] = useState<boolean>(false);
  function edit(): void {
    setEdited(true);
  }
  function beginSubmission(): void {
    if (!busy) {
      setEdited(false);
    }
  }
  return (
    <Stack
      as="form"
      {...form}
      onInput={edit}
      onSubmitCapture={beginSubmission}
      gap={4}
    >
      <TextField
        autoComplete="email"
        defaultValue={emailToShow(state)}
        error={fieldError(state)}
        label={words.emailLabel}
        name="email"
        required={true}
        type="email"
      />
      {state.kind === "error" && <Alert>{state.message}</Alert>}
      <Button aria-disabled={busy} busy={busy} type="submit">
        {words.send}
      </Button>
      <FormStatus>
        {edited === false && statusOf(state, busy, words.sending)}
      </FormStatus>
    </Stack>
  );
}

export { LinkRequestForm };
