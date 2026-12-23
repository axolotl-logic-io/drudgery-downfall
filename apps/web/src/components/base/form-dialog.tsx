"use client";

import { Dialog } from "@base-ui/react/dialog";
import {
  type FocusEvent,
  isValidElement,
  type JSX,
  type ReactNode,
  useCallback,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { DialogSurface } from "@/components/base/dialog-surface.tsx";
import { useDialogPortal } from "@/hooks/shared/use-dialog-portal.ts";

// The dialog wraps focus with preventScroll. Reveal controls inside this panel
// without moving focus or changing the browser's selection in a field.
function revealFocusedControl(event: FocusEvent<HTMLDivElement>): void {
  const { target, currentTarget } = event;
  if (target instanceof HTMLElement && currentTarget.contains(target)) {
    target.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "instant",
    });
  }
}

// An expanded combobox, a populated search, or an open note handles Escape.
function willFieldHandleEscape(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.hasAttribute("data-note-field") ||
      (target instanceof HTMLInputElement &&
        target.type === "search" &&
        target.value !== "") ||
      (target.getAttribute("role") === "combobox" &&
        target.getAttribute("aria-expanded") === "true"))
  );
}

// A modal form with a supplied trigger.
// Focus stays inside while open and returns to the trigger on close.
// With a null trigger, callers control open and can place focus using
// onOpenAutoFocus and onCloseAutoFocus.
export function FormDialog({
  title,
  sheet,
  wide,
  description,
  closeLabel,
  closeDisabled,
  children,
  trigger,
  open,
  onOpenChange,
  onOpenAutoFocus,
  onCloseAutoFocus,
}: {
  title: string;
  sheet?: boolean;
  wide?: boolean;
  description?: string;
  closeLabel: string;
  closeDisabled?: boolean;
  children: ReactNode;
  trigger: ReactNode;
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  onOpenAutoFocus?:
    | ((popup: HTMLDivElement) => boolean | HTMLElement | null | undefined)
    | undefined;
  onCloseAutoFocus?:
    | (() => boolean | HTMLElement | null | undefined)
    | undefined;
}): JSX.Element {
  const { triggerRef, container, changeOpen } = useDialogPortal(onOpenChange);
  const handleOpenChange = useCallback(
    (shouldOpen: boolean, details: Dialog.Root.ChangeEventDetails): void => {
      if (
        !shouldOpen &&
        ((details.reason === "outside-press" && closeDisabled === true) ||
          (details.reason === "escape-key" &&
            (closeDisabled === true ||
              willFieldHandleEscape(details.event.target))))
      ) {
        details.cancel();
        return;
      }
      changeOpen(shouldOpen);
    },
    [changeOpen, closeDisabled],
  );
  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      {isValidElement(trigger) && (
        <Dialog.Trigger render={trigger} ref={triggerRef} />
      )}
      <Dialog.Portal container={container}>
        <DialogSurface
          title={title}
          description={description}
          close={
            <Dialog.Close
              render={
                <Button
                  variant="icon"
                  icon="close"
                  label={closeLabel}
                  disabled={closeDisabled}
                />
              }
            />
          }
          sheet={sheet}
          wide={wide}
          onFocusCapture={revealFocusedControl}
          focusPopup={onOpenAutoFocus}
          finalFocus={onCloseAutoFocus}
        >
          {children}
        </DialogSurface>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
