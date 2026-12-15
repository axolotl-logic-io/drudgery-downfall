"use client";

import { type JSX, useCallback } from "react";
import { reportAsyncEventFailure } from "@/components/async-event.ts";
import { useAccountTimer } from "@/components/timer/account-timer-context.ts";
import {
  startBrowserTimer,
  usePanelSchedule,
} from "@/components/timer/panel-schedule.ts";
import { TimerDisplay } from "@/components/timer/timer-display.tsx";
import { TimerSettings } from "@/components/timer/timer-setup.tsx";
import type { GrimoireId } from "@/ids.ts";
import type { TimerSchedule } from "@/timer/schedule.ts";

function PanelTimer({
  questId,
}: {
  readonly questId?: GrimoireId;
} = {}): JSX.Element {
  const timer = useAccountTimer();
  const schedule = usePanelSchedule();
  const start = useCallback(
    (next: TimerSchedule): void => {
      if (timer === undefined) {
        startBrowserTimer(next);
        return;
      }
      reportAsyncEventFailure(timer.start(next));
    },
    [timer],
  );
  return (
    <div
      data-panel-timer=""
      className="grid min-w-0 gap-3 [:is([data-side-panel-heading])+&]:mt-3"
    >
      {schedule !== undefined && (
        <TimerDisplay
          schedule={schedule}
          showNextDuration={true}
          questId={questId}
        />
      )}
      <TimerSettings onStart={start} schedule={schedule} />
    </div>
  );
}

export { PanelTimer };
