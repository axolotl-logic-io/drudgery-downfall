"use client";

import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, type SubmitEvent, useState } from "react";
import type { ActionProblem, ActionResult, ShownProblem } from "@/domain/shared/action-result.ts";
import { NICKNAME_MAX } from "@/shared/constants/skirmishes.ts";
import { Button } from "@/web/base/button.tsx";
import { TextField } from "@/web/base/field.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { useAction } from "@/web/shared/use-action.ts";

/** Asks for the name that a fighter goes by in a skirmish. */
function NicknameForm({
  submitLabel,
  failed,
  send,
  children,
}: {
  readonly submitLabel: string;
  readonly failed: string;
  readonly send: (nickname: string) => Promise<ActionResult | ActionProblem>;
  readonly children?: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const [problem, setProblem] = useState<ShownProblem | undefined>(undefined);
  const { start, busy } = useAction(failed, { onProblem: setProblem });
  const isNickname = problem?.field === "nickname";
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    const nickname = String(new FormData(event.currentTarget).get("nickname"));
    start(() => send(nickname));
  }
  return (
    <Stack as="form" gap={4} noValidate={true} onSubmit={submit}>
      <TextField
        autoComplete="off"
        error={isNickname ? problem.text : undefined}
        label={t("skirmish.nicknameLabel")}
        maxLength={NICKNAME_MAX}
        name="nickname"
        readOnly={busy}
        required={true}
      />
      {children}
      {problem !== undefined && !isNickname && <Alert>{problem.text}</Alert>}
      <Button busy={busy} type="submit">
        {submitLabel}
      </Button>
    </Stack>
  );
}

export { NicknameForm };
