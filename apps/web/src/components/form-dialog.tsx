"use client";

import { Dialog } from "radix-ui";
import type { FocusEvent, JSX, ReactNode } from "react";
import { Button } from "@/components/ui/button.tsx";
import { DialogSurface } from "@/components/ui/dialog-surface.tsx";
import { Icon } from "@/components/ui/icon.tsx";
import { useDialogPortal } from "@/components/ui/use-dialog-portal.ts";

// Radix wraps focus with preventScroll. Reveal controls inside this panel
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
function keepDialogForField(event: KeyboardEvent): void {
  const { target } = event;
  if (
    target instanceof HTMLElement &&
    (target.hasAttribute("data-note-field") ||
      (target instanceof HTMLInputElement &&
        target.type === "search" &&
        target.value !== "") ||
      (target.getAttribute("role") === "combobox" &&
        target.getAttribute("aria-expanded") === "true"))
  ) {
    event.preventDefault();
  }
}

function preventDismiss(event: Event): void {
  event.preventDefault();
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
  onOpenAutoFocus?: ((event: Event) => void) | undefined;
  onCloseAutoFocus?: ((event: Event) => void) | undefined;
}): JSX.Element {
  const { triggerRef, container, changeOpen } = useDialogPortal(onOpenChange);
  let handleEscape: (event: KeyboardEvent) => void = keepDialogForField;
  let outside: ((event: Event) => void) | undefined;
  if (closeDisabled === true) {
    handleEscape = preventDismiss;
    outside = preventDismiss;
  }
  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      {trigger !== null && (
        <Dialog.Trigger asChild={true} ref={triggerRef}>
          {trigger}
        </Dialog.Trigger>
      )}
      <Dialog.Portal container={container}>
        <DialogSurface
          parts={Dialog}
          title={title}
          description={description}
          close={
            <Dialog.Close asChild={true}>
              <Button
                aria-label={closeLabel}
                disabled={closeDisabled}
                className="min-w-(--target-size) shrink-0"
                variant="secondary"
              >
                <Icon name="close" />
              </Button>
            </Dialog.Close>
          }
          sheet={sheet}
          wide={wide}
          onFocusCapture={revealFocusedControl}
          onEscapeKeyDown={handleEscape}
          onInteractOutside={outside}
          onOpenAutoFocus={onOpenAutoFocus}
          onCloseAutoFocus={onCloseAutoFocus}
        >
          {children}
        </DialogSurface>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
