"use client";

import { type RefObject, useRef, useState } from "react";

// The modal drawer around an element, if any. It sits in the browser's top
// layer, so a dialog or menu it opens must portal inside it to stay visible and
// interactive.
function modalDrawerOf(
  element: Element | null | undefined,
): HTMLElement | undefined {
  return element?.closest<HTMLElement>("dialog:modal") ?? undefined;
}

// Opens a dialog inside the modal drawer that holds its trigger.
function useDialogPortal(onOpenChange?: (isOpen: boolean) => void): {
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly container: HTMLElement | undefined;
  readonly changeOpen: (isOpen: boolean) => void;
} {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLElement>();
  function changeOpen(isOpen: boolean): void {
    if (isOpen) {
      setContainer(modalDrawerOf(triggerRef.current));
    }
    onOpenChange?.(isOpen);
  }
  return { triggerRef, container, changeOpen };
}

export { modalDrawerOf, useDialogPortal };
