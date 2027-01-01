"use client";

import { type JSX, type ReactNode, type SubmitEvent, useState } from "react";
import type { ActionProblem, ActionResult, ShownProblem } from "@/domain/shared/action-result.ts";
import { Button } from "@/web/base/button.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { useAction } from "@/web/shared/use-action.ts";

/** Starts or joins a fight. */
function EnterFightForm({
  submitLabel,
  failed,
  send,
  children,
}: {
  readonly submitLabel: string;
  readonly failed: string;
  readonly send: () => Promise<ActionResult | ActionProblem>;
  readonly children?: ReactNode;
}): JSX.Element {
  const [problem, setProblem] = useState<ShownProblem | undefined>(undefined);
  const { start, busy } = useAction(failed, { onProblem: setProblem });
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    start(send);
  }
  return (
    <Stack as="form" gap={4} noValidate={true} onSubmit={submit}>
      {children}
      {problem !== undefined && <Alert>{problem.text}</Alert>}
      <Button busy={busy} type="submit">
        {submitLabel}
      </Button>
    </Stack>
  );
}

export { EnterFightForm };
