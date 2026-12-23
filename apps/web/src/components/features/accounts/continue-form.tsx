"use client";

import {
  type ChangeEvent,
  type JSX,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in.ts";
import { Button } from "@/components/base/button.tsx";
import { TextField } from "@/components/base/field.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { TimeZoneField } from "@/components/features/accounts/time-zone-field.tsx";
import { USER_NAME_MAX_LENGTH } from "@/constants/features/accounts/accounts.ts";
import { SIGN_IN_DESTINATION_PARAMETER } from "@/constants/shared/routes.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { useFormAction } from "@/hooks/shared/use-form-action.ts";

type ContinueState = FormState<never, "invalid" | "error">;

const IDLE: ContinueState = { kind: "idle" };
function continueSignIn(
  _previous: ContinueState,
  form: FormData,
): Promise<ContinueState> {
  return continueSignInAction(form);
}
function continueFailed(): ContinueState {
  return { kind: "error", message: LINK_PAGE_COPY.continueFailed };
}
function ContinueForm({
  token,
  destination,
  signup,
  timeZones,
}: {
  readonly token: string;
  readonly destination: string | undefined;
  readonly signup: boolean;
  // The time zones to choose from at sign-up.
  readonly timeZones: readonly string[];
}): JSX.Element {
  const [name, setName] = useState("");
  const changeName = useCallback(
    (event: ChangeEvent<HTMLInputElement>): void => {
      setName(event.currentTarget.value);
    },
    [],
  );
  const { state, form, pending } = useFormAction(
    continueSignIn,
    IDLE,
    continueFailed,
  );
  const nameRef = useRef<HTMLInputElement>(null);
  // Continue is disabled while it runs, which drops its focus; a refused
  // name takes focus, so its error, which describes the field, is read.
  useEffect(() => {
    if (state.kind === "invalid") {
      nameRef.current?.focus();
    }
  }, [state]);
  let error: string | undefined;
  if (state.kind === "invalid") {
    error = state.message;
  }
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
      {signup === true && (
        <TextField
          ref={nameRef}
          label={ACCOUNT_COPY.nameLabel}
          name="name"
          value={name}
          onChange={changeName}
          autoComplete="name"
          required={true}
          maxLength={USER_NAME_MAX_LENGTH}
          error={error}
        />
      )}
      {signup === true && <TimeZoneField choices={timeZones} />}
      {state.kind === "error" && <Alert>{state.message}</Alert>}
      <Button type="submit" busy={pending} disabled={pending}>
        {LINK_PAGE_COPY.continue}
      </Button>
    </Stack>
  );
}

export { ContinueForm };
