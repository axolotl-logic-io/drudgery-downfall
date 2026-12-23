"use client";

import type { JSX } from "react";
import { Notice } from "@/components/base/form-message.tsx";
import { TimerDisplay } from "@/components/features/timer/timer-display.tsx";
import { TimerLayout } from "@/components/features/timer/timer-layout.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { usePanelSchedule } from "@/hooks/features/timer/use-panel-schedule.ts";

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
