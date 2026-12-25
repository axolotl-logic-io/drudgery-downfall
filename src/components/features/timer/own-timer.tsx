"use client";

import type { JSX } from "react";
import { Notice } from "@/components/base/form-message.tsx";
import { Medallion } from "@/components/base/medallion.tsx";
import { TimerDisplay } from "@/components/features/timer/timer-display.tsx";
import { TimerHourglass } from "@/components/features/timer/timer-hourglass.tsx";
import { TimerLayout } from "@/components/features/timer/timer-layout.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { usePanelSchedule } from "@/hooks/features/timer/use-panel-schedule.ts";

function OwnTimer(): JSX.Element {
  const schedule = usePanelSchedule();
  return (
    <TimerLayout running={schedule !== undefined}>
      {schedule === undefined && (
        <Notice
          leading={
            <Medallion>
              <TimerHourglass elapsedFraction={0} variant="medallion" />
            </Medallion>
          }
        >
          {TIMER_COPY.idle}
        </Notice>
      )}
      {schedule !== undefined && <TimerDisplay schedule={schedule} />}
    </TimerLayout>
  );
}

export { OwnTimer };
