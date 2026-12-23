"use client";

import { type JSX, useCallback, useRef, useState } from "react";
import { SidePanel } from "@/components/base/side-panel.tsx";
import { PanelTimer } from "@/components/features/timer/panel-timer.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { usePanelLayout } from "@/hooks/features/site/use-panel-layout.ts";
import { useIsWideScreen } from "@/hooks/shared/use-wide-screen.ts";

// The Timer panel at the header's right, with the timer's controls.
function TimerSidePanel(): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wide = useIsWideScreen();
  const [open, setOpen] = useState<boolean>(false);
  const [slides, setSlides] = useState(false);
  usePanelLayout("site-timer", open, slides);
  const changeOpen = useCallback((shouldOpen: boolean): void => {
    setOpen(shouldOpen);
    setSlides(dialogRef.current?.hasAttribute("data-slides") === true);
  }, []);

  return (
    <SidePanel
      className="timer-panel side-panel-sidebar"
      dialogRef={dialogRef}
      trigger={{ className: "side-panel-sidebar end-0", icon: "hourglass" }}
      side="right"
      labels={{
        panel: TIMER_COPY.panelLabel,
        expand: TIMER_COPY.openPanel,
        collapse: TIMER_COPY.closePanel,
      }}
      open={open}
      wide={wide}
      onOpenChange={changeOpen}
    >
      <PanelTimer />
    </SidePanel>
  );
}

export { TimerSidePanel };
