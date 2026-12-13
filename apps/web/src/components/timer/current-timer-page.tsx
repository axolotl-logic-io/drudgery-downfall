"use client";

import type { JSX } from "react";
import { useAccountTimer } from "@/components/timer/account-timer-context.ts";
import { TimerDisplay } from "@/components/timer/timer-display.tsx";
import { TimerPageBody } from "@/components/timer/timer-page-body.tsx";
import { TimerSetup } from "@/components/timer/timer-setup.tsx";

function CurrentTimerPage(): JSX.Element {
  const schedule = useAccountTimer()?.schedule;
  if (schedule === undefined) {
    return (
      <TimerPageBody>
        <TimerSetup />
      </TimerPageBody>
    );
  }
  return (
    <TimerPageBody running={true}>
      <TimerDisplay schedule={schedule} />
    </TimerPageBody>
  );
}

export { CurrentTimerPage };
