"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, useRef, useState } from "react";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { Button } from "@/components/base/button.tsx";
import { TextField } from "@/components/base/field.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TimeZoneField } from "@/components/features/accounts/time-zone-field.tsx";
import { USER_NAME_MAX } from "@/constants/features/accounts/accounts.ts";
import { SIGN_IN_DESTINATION_PARAMETER } from "@/constants/shared/routes.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import type { Translate } from "@/i18n/translate.ts";

type ContinueState = FormState<never, "invalid" | "error">;

const IDLE: ContinueState = { kind: "idle" };

function continueFailed(t: Translate): ContinueState {
  return { kind: "error", message: t("linkPage.continueFailed") };
}

function ContinueForm({
  token,
  destination,
  signup,
}: {
  readonly token: string;
  readonly destination: string | undefined;
  readonly signup?: { readonly timeZones: readonly string[] } | undefined;
}): JSX.Element {
  const t = useTranslations();
  const [name, setName] = useState("");
  function changeName(event: ChangeEvent<HTMLInputElement>): void {
    setName(event.currentTarget.value);
  }
  const nameRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();
  async function continueSignIn(
    _previous: ContinueState,
    sent: FormData,
  ): Promise<ContinueState> {
    const result = await continueSignInAction(sent);
    if (result.kind === "invalid") {
      focusNext(() => nameRef.current);
    }
    return result;
  }
  const { state, form, busy } = useFormAction(continueSignIn, IDLE, () =>
    continueFailed(t),
  );
  const error: string | undefined =
    state.kind === "invalid" ? state.message : undefined;
  return (
    <Stack as="form" {...form} gap={4}>
      <input name="token" type="hidden" value={token} />
      {destination !== undefined && (
        <input
          name={SIGN_IN_DESTINATION_PARAMETER}
          type="hidden"
          value={destination}
        />
      )}
      {signup !== undefined && (
        <TextField
          ref={nameRef}
          label={t("account.nameLabel")}
          hint={t("forms.characterLimit", { max: USER_NAME_MAX })}
          name="name"
          value={name}
          onChange={changeName}
          autoComplete="name"
          required={true}
          error={error}
        />
      )}
      {signup !== undefined && <TimeZoneField choices={signup.timeZones} />}
      {state.kind === "error" && <Alert>{state.message}</Alert>}
      <Button type="submit" busy={busy}>
        {t("linkPage.continue")}
      </Button>
    </Stack>
  );
}

export { ContinueForm };
