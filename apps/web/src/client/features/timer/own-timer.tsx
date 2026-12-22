"use client";

import type { JSX } from "react";
import { TimerDisplay } from "@/client/features/timer/timer-display.tsx";
import { Notice } from "@/components/ui/form-message.tsx";
import { TIMER_COPY } from "@/copy/timer.ts";
import { usePanelSchedule } from "@/hooks/use-panel-schedule.ts";
import { TimerLayout } from "@/shared/presentation/timer/timer-layout.tsx";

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
