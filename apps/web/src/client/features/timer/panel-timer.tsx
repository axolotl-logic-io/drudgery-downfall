"use client";

import { type JSX, useCallback } from "react";
import { useAccountTimer } from "@/client/features/timer/account-timer-context.ts";
import {
  startBrowserTimer,
  usePanelSchedule,
} from "@/client/features/timer/panel-schedule.ts";
import { TimerDisplay } from "@/client/features/timer/timer-display.tsx";
import { TimerSettings } from "@/client/features/timer/timer-setup.tsx";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import type { TimerSchedule } from "@/shared/domain/timer/schedule.ts";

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
