import { useLayoutEffect } from "react";
import { useHeaderPanelElement } from "@/web/features/site/header-panel-context.ts";

function usePanelLayout(panel: "timer" | "essay", isOpen: boolean, canSlide: boolean): void {
  const shell = useHeaderPanelElement("shell");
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
