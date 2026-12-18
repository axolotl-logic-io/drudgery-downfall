import type { Metadata } from "next";
import type { JSX } from "react";
import { InvalidTimer } from "@/client/features/timer/timer-display.tsx";
import { TimerLayout } from "@/shared/presentation/timer/timer-layout.tsx";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.runningTitle };

// Incomplete links and links with extra path segments keep public setup
// recovery available, just like invalid values in a complete timer link.
export default function InvalidTimerPage(): JSX.Element {
  return (
    <TimerLayout>
      <InvalidTimer />
    </TimerLayout>
  );
}
