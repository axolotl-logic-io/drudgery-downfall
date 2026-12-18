import type { Metadata } from "next";
import type { JSX } from "react";
import { TimerLayout } from "@/shared/presentation/timer/timer-layout.tsx";
import { TimerSetup } from "@/client/features/timer/timer-setup.tsx";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.setupTitle };

export default function TimerSetupPage(): JSX.Element {
  return (
    <TimerLayout>
      <TimerSetup />
    </TimerLayout>
  );
}
