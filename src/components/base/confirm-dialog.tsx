"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import {
  type JSX,
  type ReactElement,
  useCallback,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { DialogActions } from "@/components/base/dialog-actions.tsx";
import { DialogSurface } from "@/components/base/dialog-surface.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { useDialogPortal } from "@/hooks/shared/use-dialog-portal.ts";

function ConfirmDialog({
  trigger,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  focusHandledOnConfirm,
  tone,
  hasBin,
}: {
  readonly trigger: ReactElement;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel: string;
  readonly cancelLabel: string;
  readonly onConfirm: () => void;
  readonly focusHandledOnConfirm?: boolean;
  readonly tone?: "danger" | undefined;
  readonly hasBin?: boolean;
}): JSX.Element {
  const showsBin = hasBin ?? tone === "danger";
  const confirmedRef = useRef<boolean>(false);
  const [open, setOpen] = useState(false);
  const { triggerRef, container, changeOpen } = useDialogPortal(setOpen);
  function confirm(): void {
    confirmedRef.current = true;
    onConfirm();
  }
  const cancelRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useCallback((): boolean => {
    const shouldRestoreFocus = !(
      confirmedRef.current && focusHandledOnConfirm === true
    );
    confirmedRef.current = false;
    return shouldRestoreFocus;
  }, [focusHandledOnConfirm]);
  return (
    <AlertDialog.Root open={open} onOpenChange={changeOpen}>
      <AlertDialog.Trigger render={trigger} ref={triggerRef} />
      <AlertDialog.Portal container={container}>
        <DialogSurface
          title={title}
          description={description}
          initialFocus={cancelRef}
          finalFocus={restoreFocus}
        >
          <DialogActions>
            <AlertDialog.Close
              render={
                <Button ref={cancelRef} variant="secondary">
                  {cancelLabel}
                </Button>
              }
            />
            <AlertDialog.Close
              render={
                <Button onClick={confirm} tone={tone}>
                  {showsBin === true && <Icon name="trash" />}
                  {confirmLabel}
                </Button>
              }
            />
          </DialogActions>
        </DialogSurface>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}

export { ConfirmDialog };
