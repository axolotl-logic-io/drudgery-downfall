"use client";

import { useSearchParams } from "next/navigation";
import { type JSX, type ReactNode, useCallback, useRef, useState } from "react";
import { SidePanel } from "@/components/side-panel.tsx";
import { PanelTimer } from "@/components/timer/panel-timer.tsx";
import { useWideScreen } from "@/components/use-wide-screen.ts";
import {
  TIMER_PREFERENCES_OPEN,
  TIMER_PREFERENCES_PARAM,
} from "@/timer/schedule.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

type TimerSidePanelProps =
  | { readonly kind: "timer"; readonly children?: ReactNode }
  | { readonly kind: "site-timer" };

function opensPreferences(search: URLSearchParams | null): boolean {
  return search?.get(TIMER_PREFERENCES_PARAM) === TIMER_PREFERENCES_OPEN;
}

function TimerSidePanel(props: TimerSidePanelProps): JSX.Element {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const wide = useWideScreen();
  const search = useSearchParams();
  const [opened, setOpened] = useState<boolean>(false);
  const openOnArrival = props.kind === "timer" && opensPreferences(search);
  const changeOpen = useCallback(
    (next: boolean): void => {
      setOpened(next);
      if (!next && openOnArrival) {
        const address = new URL(globalThis.location.href);
        if (opensPreferences(address.searchParams)) {
          address.searchParams.delete(TIMER_PREFERENCES_PARAM);
          globalThis.history.replaceState(null, "", address);
        }
      }
    },
    [openOnArrival],
  );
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
      open={opened || openOnArrival}
      wide={wide}
      onOpenChange={changeOpen}
    >
      {contents}
    </SidePanel>
  );
}

export { TimerSidePanel };
