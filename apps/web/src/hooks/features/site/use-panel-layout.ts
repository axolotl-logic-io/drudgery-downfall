import { use, useLayoutEffect } from "react";
import { HeaderPanelContext } from "@/components/features/site/header-panel-context.ts";

// A panel publishes its layout state where the header and page content meet.
function usePanelLayout(
  panel: "site-timer" | "grimoire",
  isOpen: boolean,
  canSlide: boolean,
): void {
  const shell = use(HeaderPanelContext)?.shell;
  // Change the attributes in place. Removing one between updates would drop
  // the transition that slides the page.
  useLayoutEffect(() => {
    shell?.toggleAttribute(`data-${panel}-open`, isOpen);
    shell?.toggleAttribute(`data-${panel}-slides`, canSlide);
  }, [panel, isOpen, shell, canSlide]);
  useLayoutEffect(
    () => (): void => {
      shell?.removeAttribute(`data-${panel}-open`);
      shell?.removeAttribute(`data-${panel}-slides`);
    },
    [panel, shell],
  );
}

export { usePanelLayout };
