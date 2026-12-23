"use client";

import type { ComponentProps, JSX, ReactNode, SubmitEvent } from "react";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert, FormStatus } from "@/components/base/form-message.tsx";

interface ComposerDialog
  extends Pick<
    ComponentProps<typeof FormDialog>,
    "title" | "closeLabel" | "trigger" | "onCloseAutoFocus"
  > {
  readonly initiallyOpen?: boolean;
  readonly cancelLabel: string;
  readonly submitLabel: string;
  readonly pending?: string;
}

// The dialog around a TaskComposer's fields, body.
function ComposerDialogForm({
  dialog,
  busy,
  saving,
  open,
  send,
  body,
  problem,
  changeOpen,
  opened,
  reset,
}: {
  readonly dialog: ComposerDialog;
  readonly busy: boolean;
  readonly saving: boolean;
  readonly open: boolean;
  readonly send: (event: SubmitEvent<HTMLFormElement>) => void;
  readonly body: ReactNode;
  readonly problem: string | undefined;
  readonly changeOpen: (next: boolean) => void;
  readonly opened: () => boolean | HTMLElement | null | undefined;
  readonly reset: () => boolean | HTMLElement | null | undefined;
}): JSX.Element {
  const { submitLabel, pending, cancelLabel } = dialog;
  return (
    <FormDialog
      title={dialog.title}
      closeLabel={dialog.closeLabel}
      closeDisabled={saving}
      trigger={dialog.trigger}
      open={open}
      onOpenChange={changeOpen}
      onOpenAutoFocus={opened}
      onCloseAutoFocus={reset}
    >
      <form className="grid min-w-0 gap-3" noValidate={true} onSubmit={send}>
        {body}
        {problem !== undefined && <Alert>{problem}</Alert>}
        {pending !== undefined && (
          <FormStatus icon="more">{saving === true && pending}</FormStatus>
        )}
        <DialogActions>
          <DialogCancel disabled={saving}>{cancelLabel}</DialogCancel>
          <Button busy={busy} disabled={busy} type="submit">
            {submitLabel}
          </Button>
        </DialogActions>
      </form>
    </FormDialog>
  );
}

export { ComposerDialogForm };
