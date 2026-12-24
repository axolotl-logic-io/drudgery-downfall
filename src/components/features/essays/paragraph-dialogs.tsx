"use client";

import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";

function ParagraphLeaveDialog({
  busy,
  onClose,
  finalFocus,
  onDiscard,
  onSaveAndLeave,
}: {
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly finalFocus: () => boolean;
  readonly onDiscard: () => void;
  readonly onSaveAndLeave: () => void;
}): JSX.Element {
  function onOpenChange(shouldOpen: boolean): void {
    if (!shouldOpen) {
      onClose();
    }
  }
  return (
    <FormDialog
      title={COPY.unsaved}
      closeLabel={COPY.close}
      closeDisabled={busy}
      trigger={null}
      open={true}
      onOpenChange={onOpenChange}
      finalFocus={finalFocus}
    >
      <DialogActions>
        <DialogCancel disabled={busy}>{COPY.keepWriting}</DialogCancel>
        <Button variant="secondary" disabled={busy} onClick={onDiscard}>
          {COPY.discard}
        </Button>
        <Button busy={busy} onClick={onSaveAndLeave}>
          {COPY.saveAndLeave}
        </Button>
      </DialogActions>
    </FormDialog>
  );
}

export { ParagraphLeaveDialog };
