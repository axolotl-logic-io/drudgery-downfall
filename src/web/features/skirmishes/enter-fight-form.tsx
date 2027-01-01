"use client";

import type { JSX, ReactNode, SubmitEvent } from "react";
import type { ActionProblem, ActionResult } from "@/domain/shared/action-result.ts";
import { Button } from "@/web/base/button.tsx";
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
  const { start, busy } = useAction(failed);
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    start(send);
  }
  return (
    <Stack as="form" gap={4} noValidate={true} onSubmit={submit}>
      {children}
      <Button busy={busy} type="submit">
        {submitLabel}
      </Button>
    </Stack>
  );
}

export { EnterFightForm };
