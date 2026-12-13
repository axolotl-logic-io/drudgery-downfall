"use client";

import { type JSX, type ReactNode, useRef, useState } from "react";
import { SidePanel } from "@/components/side-panel.tsx";
import { PanelTimer } from "@/components/timer/panel-timer.tsx";
import { useWideScreen } from "@/components/use-wide-screen.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

type TimerSidePanelProps =
  | { readonly kind: "timer"; readonly children?: ReactNode }
  | { readonly kind: "site-timer" };

function TimerSidePanel(props: TimerSidePanelProps): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wide = useWideScreen();
  const [open, setOpen] = useState(false);
  let openLabel: string = TIMER_COPY.openPanel;
  let closeLabel: string = TIMER_COPY.closePanel;
  let label: string | undefined = TIMER_COPY.panelLabel;
  let contents: ReactNode = <PanelTimer />;
  if (props.kind === "timer") {
    openLabel = TIMER_COPY.preferences;
    closeLabel = TIMER_COPY.closePreferences;
    label = undefined;
    contents = props.children;
  }

  return (
    <SidePanel
      kind={props.kind}
      className="timer-panel side-panel-sidebar"
      dialogRef={dialogRef}
      triggerClassName="timer-panel-toggle end-0 bg-sidebar-surface"
      side="right"
      label={label}
      openLabel={openLabel}
      closeLabel={closeLabel}
      open={open}
      wide={wide}
      onOpenChange={setOpen}
    >
      {contents}
    </SidePanel>
  );
}

export { TimerSidePanel };
