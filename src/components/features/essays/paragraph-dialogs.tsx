"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";

function ParagraphLeaveDialog({
  busy,
  onClose,
  finalFocus,
  onDiscard,
  onSaveAndLeave,
}: {
  readonly busy: boolean;
  readonly onClose: () => void;
  readonly finalFocus: () => boolean | undefined;
  readonly onDiscard: () => void;
  readonly onSaveAndLeave: () => void;
}): JSX.Element {
  const t = useTranslations();
  function onOpenChange(shouldOpen: boolean): void {
    if (!shouldOpen) {
      onClose();
    }
  }
  return (
    <FormDialog
      title={t("essay.unsaved")}
      closeLabel={t("essay.close")}
      closeDisabled={busy}
      open={true}
      onOpenChange={onOpenChange}
      finalFocus={finalFocus}
    >
      <DialogActions>
        <DialogCancel disabled={busy}>{t("essay.keepWriting")}</DialogCancel>
        <Button variant="secondary" disabled={busy} onClick={onDiscard}>
          {t("essay.discard")}
        </Button>
        <Button busy={busy} onClick={onSaveAndLeave}>
          {t("essay.saveAndLeave")}
        </Button>
      </DialogActions>
    </FormDialog>
  );
}

export { ParagraphLeaveDialog };
