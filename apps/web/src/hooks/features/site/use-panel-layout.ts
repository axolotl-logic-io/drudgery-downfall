import { use, useLayoutEffect } from "react";
import { HeaderPanelContext } from "@/components/features/site/header-panel-context.ts";

// A panel publishes its layout state where the header and page content meet.
function usePanelLayout(
  panel: "site-timer" | "quest",
  isOpen: boolean,
  canSlide: boolean,
): void {
  const shell = use(HeaderPanelContext)?.shell;
  useLayoutEffect((): (() => void) | undefined => {
    if (shell === undefined || shell === null) {
      return undefined;
    }
    shell.toggleAttribute(`data-${panel}-open`, isOpen);
    shell.toggleAttribute(`data-${panel}-slides`, canSlide);
    return (): void => {
      shell.removeAttribute(`data-${panel}-open`);
      shell.removeAttribute(`data-${panel}-slides`);
    };
  }, [panel, isOpen, shell, canSlide]);
}

export { usePanelLayout };
