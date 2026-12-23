"use client";

import { type JSX, type ReactNode, type SubmitEvent, useCallback } from "react";
import { Button } from "@/components/base/button.tsx";
import { DialogCancel } from "@/components/base/dialog-actions.tsx";
import {
  DialogStepFoot,
  DialogStepForm,
} from "@/components/base/dialog-steps.tsx";
import { Icon } from "@/components/base/icon.tsx";

// The first step of a dialog: a group of choices, then Cancel and Next.
function ChoiceStep({
  copy,
  onNext,
  children,
}: {
  readonly copy: { readonly cancel: string; readonly next: string };
  readonly onNext: () => void;
  readonly children: ReactNode;
}): JSX.Element {
  const next = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      onNext();
    },
    [onNext],
  );
  return (
    <DialogStepForm onSubmit={next}>
      {children}
      <DialogStepFoot>
        <DialogCancel>{copy.cancel}</DialogCancel>
        <Button type="submit">
          {copy.next}
          <Icon name="chevron-right" />
        </Button>
      </DialogStepFoot>
    </DialogStepForm>
  );
}

export { ChoiceStep };
