"use client";

import type { JSX } from "react";
import { usePanelSchedule } from "@/client/features/timer/panel-schedule.ts";
import { TimerDisplay } from "@/client/features/timer/timer-display.tsx";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import { TimerLayout } from "@/shared/presentation/timer/timer-layout.tsx";
import { Notice } from "@/shared/presentation/ui/form-message.tsx";

// The Timer page: the timer the Timer panel runs, or where to start one.
function OwnTimer(): JSX.Element {
  const schedule = usePanelSchedule();
  return (
    <TimerLayout running={schedule !== undefined}>
      {schedule === undefined && <Notice>{TIMER_COPY.idle}</Notice>}
      {schedule !== undefined && (
        <TimerDisplay schedule={schedule} showNextDuration={true} />
      )}
    </TimerLayout>
  );
}

export { OwnTimer };
