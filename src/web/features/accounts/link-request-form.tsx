"use client";

import { useTranslations } from "next-intl";
import { type JSX, useState } from "react";
import type { LinkRequestState } from "@/domain/features/accounts/link-request-state.ts";
import type { Translate } from "@/i18n/translate.ts";
import { Button } from "@/web/base/button.tsx";
import { TextField } from "@/web/base/field.tsx";
import { Alert, BusyStatus, FormStatus } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { useFormAction } from "@/web/shared/use-form-action.ts";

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

function sendFailed(t: Translate, previous: LinkRequestState): LinkRequestState {
  return {
    kind: "error",
    message: t("login.sendFailed"),
    email: emailToShow(previous),
  };
}

function problemOf(state: LinkRequestState): string | undefined {
  return state.kind === "error" ? state.message : undefined;
}

function LinkRequestForm({
  action,
}: {
  readonly action: (state: LinkRequestState, formData: FormData) => Promise<LinkRequestState>;
}): JSX.Element {
  const t = useTranslations();
  const { state, form, busy, formProblem } = useFormAction(
    action,
    IDLE,
    (previous) => sendFailed(t, previous),
    problemOf,
  );
  const [edited, setEdited] = useState<boolean>(false);
  function edit(): void {
    setEdited(true);
  }
  function beginSubmission(): void {
    setEdited(false);
  }
  return (
    <Stack as="form" {...form} onInput={edit} onSubmitCapture={beginSubmission} gap={4}>
      <TextField
        autoComplete="email"
        defaultValue={emailToShow(state)}
        error={fieldError(state)}
        label={t("login.emailLabel")}
        name="email"
        required={true}
        type="email"
      />
      {formProblem !== undefined && <Alert>{formProblem}</Alert>}
      <Button busy={busy} type="submit">
        {t("login.send")}
      </Button>
      <BusyStatus>{busy && t("login.sending")}</BusyStatus>
      <FormStatus>{!(edited || busy) && state.kind === "sent" && state.message}</FormStatus>
    </Stack>
  );
}

export { LinkRequestForm };
