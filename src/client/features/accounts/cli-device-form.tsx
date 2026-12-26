"use client";

import { useTranslations } from "next-intl";
import { type JSX, useRef } from "react";
import { approveDeviceAction } from "@/actions/features/accounts/cli-actions.ts";
import { Button } from "@/client/base/button.tsx";
import { TextField } from "@/client/base/field.tsx";
import { Alert, Notice } from "@/client/base/form-message.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { useFormAction } from "@/client/shared/use-form-action.ts";
import { useNextFocus } from "@/client/shared/use-next-focus.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import {
  CLI_APPROVAL_MINUTES,
  CLI_CODE_FIELD,
} from "@/shared/constants/cli.ts";

type DeviceState = FormState<unknown, "invalid" | "error">;

const IDLE: DeviceState = { kind: "idle" };

function CliDeviceForm(): JSX.Element {
  const t = useTranslations();
  const codeRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();
  async function approve(
    previous: DeviceState,
    sent: FormData,
  ): Promise<DeviceState> {
    const result = await approveDeviceAction(previous, sent);
    if (result.kind === "invalid") {
      focusNext(() => codeRef.current);
    }
    return result;
  }
  const { state, form, busy } = useFormAction<DeviceState>(
    approve,
    IDLE,
    () => ({
      kind: "error",
      message: t("cli.approveFailed"),
    }),
  );
  if (state.kind === "saved") {
    return (
      <Notice>
        <span role="status">{t("cli.deviceApproved")}</span>
      </Notice>
    );
  }
  return (
    <Stack as="form" {...form} gap={4}>
      <TextField
        ref={codeRef}
        label={t("cli.deviceCode")}
        hint={t("cli.deviceCodeHint", { minutes: CLI_APPROVAL_MINUTES })}
        name={CLI_CODE_FIELD}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        required={true}
        error={state.kind === "invalid" ? state.message : undefined}
      />
      <Notice>{t("cli.deviceWarning")}</Notice>
      {state.kind === "error" && <Alert>{state.message}</Alert>}
      <Button type="submit" busy={busy}>
        {t("cli.approve")}
      </Button>
    </Stack>
  );
}

export { CliDeviceForm };
