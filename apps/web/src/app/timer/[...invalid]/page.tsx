import type { Metadata } from "next";
import type { JSX } from "react";
import { InvalidTimer } from "@/components/features/timer/timer-display.tsx";
import { TimerLayout } from "@/components/features/timer/timer-layout.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.runningTitle };

// Incomplete links and links with extra path segments say why, just like
// invalid values in a complete timer link.
export default function InvalidTimerPage(): JSX.Element {
  return (
    <TimerLayout>
      <InvalidTimer />
    </TimerLayout>
  );
}
