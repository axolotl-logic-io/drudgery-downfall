"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { answerCliAction } from "@/actions/features/accounts/cli-actions.ts";
import { Button } from "@/client/base/button.tsx";
import { Alert } from "@/client/base/form-message.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { useFormAction } from "@/client/shared/use-form-action.ts";
import type { FormState } from "@/domain/shared/form-state.ts";
import {
  CLI_ANSWER_FIELD,
  CLI_ANSWERS,
  CLI_REQUEST_FIELD,
} from "@/shared/constants/cli.ts";

type AnswerState = FormState<never, "error">;

const IDLE: AnswerState = { kind: "idle" };

function CliApprovalForm({
  signedQuery,
}: {
  readonly signedQuery: string;
}): JSX.Element {
  const t = useTranslations();
  const { state, form, busy } = useFormAction<AnswerState>(
    answerCliAction,
    IDLE,
    () => ({
      kind: "error",
      message: t("cli.approveFailed"),
    }),
  );
  return (
    <Stack as="form" {...form} gap={4}>
      <input name={CLI_REQUEST_FIELD} type="hidden" value={signedQuery} />
      {state.kind === "error" && <Alert>{state.message}</Alert>}
      <Button
        type="submit"
        name={CLI_ANSWER_FIELD}
        value={CLI_ANSWERS.approve}
        busy={busy}
      >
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
