"use client";

import { Dialog } from "@base-ui/react/dialog";
import type {
  ComponentProps,
  FocusEvent,
  JSX,
  ReactElement,
  ReactNode,
} from "react";
import { Button } from "@/client/base/button.tsx";
import { DialogSurface } from "@/client/base/dialog-surface.tsx";
import { useDialogPortal } from "@/client/shared/use-dialog-portal.ts";

function revealFocusedControl(event: FocusEvent<HTMLDivElement>): void {
  const { target, currentTarget } = event;
  // A press must not move its own target, so only focus that shows is revealed.
  if (
    target instanceof HTMLElement &&
    currentTarget.contains(target) &&
    target.matches(":focus-visible")
  ) {
    target.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: "instant",
    });
  }
}

function willFieldHandleEscape(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    ((target instanceof HTMLInputElement &&
      target.type === "search" &&
      target.value !== "") ||
      (target.getAttribute("role") === "combobox" &&
        target.getAttribute("aria-expanded") === "true"))
  );
}

function FormDialog({
  title,
  sheet,
  noticeBelow,
  width,
  description,
  closeLabel,
  closeDisabled,
  children,
  trigger,
  open,
  onOpenChange,
  onClosed,
  initialFocus,
  finalFocus,
}: {
  title: string;
  sheet?: boolean;
  noticeBelow?: boolean | undefined;
  width?: ComponentProps<typeof DialogSurface>["width"];
  description?: string;
  closeLabel: string;
  closeDisabled?: boolean;
  children: ReactNode;
  trigger?: ReactElement | undefined;
  open?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  onClosed?: (() => void) | undefined;
  initialFocus?:
    | ((popup: HTMLDivElement) => boolean | HTMLElement | null | undefined)
    | undefined;
  finalFocus?: (() => boolean | HTMLElement | null | undefined) | undefined;
}): JSX.Element {
  const { triggerRef, container, changeOpen } = useDialogPortal(onOpenChange);
  function handleOpenChange(
    shouldOpen: boolean,
    details: Dialog.Root.ChangeEventDetails,
  ): void {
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
  }
  function finishOpenChange(isOpen: boolean): void {
    if (!isOpen) {
      onClosed?.();
    }
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={handleOpenChange}
      onOpenChangeComplete={finishOpenChange}
    >
      {trigger !== undefined && (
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
          noticeBelow={noticeBelow}
          width={width}
          onFocusCapture={revealFocusedControl}
          initialFocus={initialFocus}
          finalFocus={finalFocus}
        >
          {children}
        </DialogSurface>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export { FormDialog };
