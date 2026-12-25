"use client";

import { type RefObject, useRef, useState } from "react";

// A modal drawer is in the browser's top layer, so a dialog that it opens must
// portal inside it.
function modalDrawerOf(
  element: Element | null | undefined,
): HTMLElement | undefined {
  return element?.closest<HTMLElement>("dialog:modal") ?? undefined;
}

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
