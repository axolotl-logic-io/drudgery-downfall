"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import { Button } from "@/components/base/button.tsx";
import { TextField } from "@/components/base/field.tsx";
import { Alert, FormStatus } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import type { LinkRequestState } from "@/domain/features/accounts/link-request-state.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import type { Translate } from "@/i18n/translate.ts";

const IDLE: LinkRequestState = { kind: "idle" };

function fieldError(state: LinkRequestState): string | undefined {
  if (state.kind === "invalid") {
    return state.message;
  }
  return undefined;
}

function emailToShow(state: LinkRequestState): string {
  if (state.kind === "idle") {
    return "";
  }
  return state.email;
}

function sendFailed(
  t: Translate,
  previous: LinkRequestState,
): LinkRequestState {
  return {
    kind: "error",
    message: t("login.sendFailed"),
    email: emailToShow(previous),
  };
}

function statusOf(
  t: Translate,
  state: LinkRequestState,
  isPending: boolean,
): string {
  if (isPending) {
    return t("login.sending");
  }
  if (state.kind === "sent") {
    return state.message;
  }
  return "";
}

function LinkRequestForm({
  action,
}: {
  readonly action: (
    state: LinkRequestState,
    formData: FormData,
  ) => Promise<LinkRequestState>;
}): JSX.Element {
  const t = useTranslations();
  const { state, form, busy } = useFormAction(action, IDLE, (previous) =>
    sendFailed(t, previous),
  );
  const [edited, setEdited] = useState<boolean>(false);
  function edit(): void {
    setEdited(true);
  }
  function beginSubmission(): void {
    setEdited(false);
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
        label={t("login.emailLabel")}
        name="email"
        required={true}
        type="email"
      />
      {state.kind === "error" && <Alert>{state.message}</Alert>}
      <Button busy={busy} type="submit">
        {t("login.send")}
      </Button>
      <FormStatus>{edited === false && statusOf(t, state, busy)}</FormStatus>
    </Stack>
  );
}

export { LinkRequestForm };
