"use client";

import { type JSX, useCallback, useRef, useState } from "react";
import { PanelTimer } from "@/client/features/timer/panel-timer.tsx";
import { usePanelLayout } from "@/client/shared/header-panel-context.ts";
import { SidePanel } from "@/client/shared/side-panel.tsx";
import { useWideScreen } from "@/client/shared/use-wide-screen.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";

// The Timer panel at the header's right, with the timer's controls.
function TimerSidePanel(): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wide = useWideScreen();
  const [open, setOpen] = useState<boolean>(false);
  const [slides, setSlides] = useState(false);
  usePanelLayout("site-timer", open, slides);
  const changeOpen = useCallback((next: boolean): void => {
    setOpen(next);
    setSlides(dialogRef.current?.hasAttribute("data-slides") === true);
  }, []);

  return (
    <SidePanel
      className="timer-panel side-panel-sidebar"
      dialogRef={dialogRef}
      trigger={{ className: "end-0 bg-sidebar-surface", icon: "hourglass" }}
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
