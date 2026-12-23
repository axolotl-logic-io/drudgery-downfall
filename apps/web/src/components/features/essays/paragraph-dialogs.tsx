"use client";

import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import { DialogActions } from "@/components/base/dialog-actions.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";

function ParagraphLeaveDialog({
  busy,
  dismiss,
  restoreFocus,
  discard,
  saveAndLeave,
}: {
  readonly busy: boolean;
  readonly dismiss: (shown: boolean) => void;
  readonly restoreFocus: () => boolean;
  readonly discard: () => void;
  readonly saveAndLeave: () => void;
}): JSX.Element {
  return (
    <FormDialog
      title={COPY.unsaved}
      closeLabel={COPY.keepWriting}
      closeDisabled={busy}
      trigger={null}
      open={true}
      onOpenChange={dismiss}
      onCloseAutoFocus={restoreFocus}
    >
      <DialogActions>
        <Button variant="secondary" disabled={busy} onClick={discard}>
          {COPY.discard}
        </Button>
        <Button busy={busy} disabled={busy} onClick={saveAndLeave}>
          {COPY.saveAndLeave}
        </Button>
      </DialogActions>
    </FormDialog>
  );
}

export { ParagraphLeaveDialog };
