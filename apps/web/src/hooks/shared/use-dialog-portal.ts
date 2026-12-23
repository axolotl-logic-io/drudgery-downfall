"use client";

import { type RefObject, useCallback, useRef, useState } from "react";

// A modal drawer sits in the browser's top layer. A dialog it opens must
// portal inside that drawer to stay visible and interactive.
function useDialogPortal(onOpenChange?: (isOpen: boolean) => void): {
  readonly triggerRef: RefObject<HTMLButtonElement | null>;
  readonly container: HTMLElement | undefined;
  readonly changeOpen: (isOpen: boolean) => void;
} {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [container, setContainer] = useState<HTMLElement>();
  const changeOpen = useCallback(
    (isOpen: boolean): void => {
      if (isOpen) {
        const drawer = triggerRef.current?.closest<HTMLElement>("dialog:modal");
        setContainer(drawer ?? undefined);
      }
      onOpenChange?.(isOpen);
    },
    [onOpenChange],
  );
  return { triggerRef, container, changeOpen };
}

export { useDialogPortal };
