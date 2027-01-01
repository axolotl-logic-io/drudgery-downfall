"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, useRef, useState } from "react";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import type { Translate } from "@/i18n/translate.ts";
import { USER_NAME_MAX } from "@/shared/constants/accounts.ts";
import {
  INVITATION_LINK_KIND,
  LINK_KIND_PARAMETER,
  SIGN_IN_DESTINATION_PARAMETER,
} from "@/shared/constants/routes.ts";
import { Button } from "@/web/base/button.tsx";
import { TextField } from "@/web/base/field.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { TimeZoneField } from "@/web/features/accounts/time-zone-field.tsx";
import { fieldProblemOf, formProblemOf } from "@/web/shared/form-problems.ts";
import { useFormAction } from "@/web/shared/use-form-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

const IDLE: FormState = { kind: "idle" };

function continueFailed(t: Translate): FormState {
  return { kind: "problem", text: t("linkPage.continueFailed") };
}

function ContinueForm({
  token,
  destination,
  isInvitation = false,
  signup,
}: {
  readonly token: string;
  readonly destination: string | undefined;
  readonly isInvitation?: boolean;
  readonly signup?: { readonly timeZones: readonly string[] } | undefined;
}): JSX.Element {
  const t = useTranslations();
  const [name, setName] = useState("");
  function changeName(event: ChangeEvent<HTMLInputElement>): void {
    setName(event.currentTarget.value);
  }
  const nameRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();
  async function continueSignIn(_previous: FormState, sent: FormData): Promise<FormState> {
    const result = await continueSignInAction(sent);
    if (fieldProblemOf(result) !== undefined) {
      focusNext(() => nameRef.current);
    }
    return result;
  }
  const { state, form, busy } = useFormAction(
    continueSignIn,
    IDLE,
    () => continueFailed(t),
    formProblemOf,
  );
  return (
    <Stack as="form" {...form} gap={4}>
      <input name="token" type="hidden" value={token} />
      {destination !== undefined && (
        <input name={SIGN_IN_DESTINATION_PARAMETER} type="hidden" value={destination} />
      )}
      {isInvitation && (
        <input name={LINK_KIND_PARAMETER} type="hidden" value={INVITATION_LINK_KIND} />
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
          error={fieldProblemOf(state)}
        />
      )}
      {signup !== undefined && <TimeZoneField choices={signup.timeZones} />}
      <Button type="submit" busy={busy}>
        {t("linkPage.continue")}
      </Button>
    </Stack>
  );
}

export { ContinueForm };
