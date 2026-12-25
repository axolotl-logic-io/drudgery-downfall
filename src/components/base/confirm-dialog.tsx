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

// Asks the user to confirm an action that replaces or removes something
// before it runs. trigger (a Button) opens the dialog. The dialog says what
// will happen, focuses the cancel button first, and calls onConfirm only when
// the user confirms. Escape and the cancel button dismiss it.
// The confirm button is primary, or danger for a removal, such as deleting
// or revoking something. A danger button shows a bin. Pass hasBin={false} for
// an action that ends something but deletes nothing.
// Opened from inside a modal <dialog>, such as the grimoire sidebar drawer, it
// opens inside that dialog, so it shows above it and the drawer's controls
// stay out of reach until it closes.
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
  // The caller moves focus after a confirmation, so the closing dialog must
  // not take it back to the trigger. Cancel still returns it there.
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
