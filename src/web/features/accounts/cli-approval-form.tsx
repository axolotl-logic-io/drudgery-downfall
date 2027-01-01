"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { answerCliAction } from "@/actions/features/accounts/cli-actions.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import { CLI_ANSWER_FIELD, CLI_ANSWERS, CLI_REQUEST_FIELD } from "@/shared/constants/cli.ts";
import { Button } from "@/web/base/button.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { formProblemOf } from "@/web/shared/form-problems.ts";
import { useFormAction } from "@/web/shared/use-form-action.ts";

const IDLE: FormState = { kind: "idle" };

function CliApprovalForm({ signedQuery }: { readonly signedQuery: string }): JSX.Element {
  const t = useTranslations();
  const { form, busy, formProblem } = useFormAction<FormState>(
    answerCliAction,
    IDLE,
    () => ({
      kind: "problem",
      text: t("cli.approveFailed"),
    }),
    formProblemOf,
  );
  return (
    <Stack as="form" {...form} gap={4}>
      <input name={CLI_REQUEST_FIELD} type="hidden" value={signedQuery} />
      {formProblem !== undefined && <Alert>{formProblem}</Alert>}
      <Button type="submit" name={CLI_ANSWER_FIELD} value={CLI_ANSWERS.approve} busy={busy}>
        {t("cli.approve")}
      </Button>
      <Button
        type="submit"
        variant="secondary"
        name={CLI_ANSWER_FIELD}
        value={CLI_ANSWERS.decline}
        busy={busy}
      >
        {t("cli.decline")}
      </Button>
    </Stack>
  );
}

export { CliApprovalForm };
