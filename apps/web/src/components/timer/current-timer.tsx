"use client";

import type { JSX } from "react";
import { useAccountTimer } from "@/components/timer/account-timer-context.ts";
import { TimerDisplay } from "@/components/timer/timer-display.tsx";
import { TimerLayout } from "@/components/timer/timer-layout.tsx";
import { TimerSetup } from "@/components/timer/timer-setup.tsx";

function CurrentTimer(): JSX.Element {
  const schedule = useAccountTimer()?.schedule;
  return (
    <TimerLayout running={schedule !== undefined}>
      {schedule === undefined && <TimerSetup />}
      {schedule !== undefined && <TimerDisplay schedule={schedule} />}
    </TimerLayout>
  );
}

export { CurrentTimer };
