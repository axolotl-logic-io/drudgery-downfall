"use client";

import { useTranslations } from "next-intl";
import { type JSX, useRef } from "react";
import { approveDeviceAction } from "@/actions/features/accounts/cli-actions.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { CLI_APPROVAL_MINUTES, CLI_CODE_FIELD } from "@/shared/constants/cli.ts";
import { Button } from "@/web/base/button.tsx";
import { TextField } from "@/web/base/field.tsx";
import { Notice } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { fieldProblemOf, formProblemOf } from "@/web/shared/form-problems.ts";
import { useFormAction } from "@/web/shared/use-form-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

const IDLE: FormState = { kind: "idle" };

function CliDeviceForm(): JSX.Element {
  const t = useTranslations();
  const codeRef = useRef<HTMLInputElement>(null);
  const focusNext = useNextFocus();
  async function approve(previous: FormState, sent: FormData): Promise<FormState> {
    const result = await approveDeviceAction(previous, sent);
    if (fieldProblemOf(result) !== undefined) {
      focusNext(() => codeRef.current);
    }
    return result;
  }
  const { state, form, busy } = useFormAction<FormState>(
    approve,
    IDLE,
    () => ({
      kind: "problem",
      text: t("cli.approveFailed"),
    }),
    formProblemOf,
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
        error={fieldProblemOf(state)}
      />
      <Notice>{t("cli.deviceWarning")}</Notice>
      <Button type="submit" busy={busy}>
        {t("cli.approve")}
      </Button>
    </Stack>
  );
}

export { CliDeviceForm };
