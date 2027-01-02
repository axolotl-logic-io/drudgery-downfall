"use client";

import { useState } from "react";
import { usePanelLocation } from "@/web/shared/use-panel-location.ts";

/** Whether a side panel is open. Going to another address closes it. */
function usePanelOpen(): readonly [open: boolean, changeOpen: (shouldOpen: boolean) => void] {
  const location = usePanelLocation();
  const [openedAt, setOpenedAt] = useState<string | undefined>(undefined);
  const isOpen = openedAt === location;
  if (openedAt !== undefined && !isOpen) {
    setOpenedAt(undefined);
  }
  function changeOpen(shouldOpen: boolean): void {
    setOpenedAt(shouldOpen ? location : undefined);
  }
  return [isOpen, changeOpen];
}

export { usePanelOpen };
