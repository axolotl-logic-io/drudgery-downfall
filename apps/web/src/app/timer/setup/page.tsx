import type { Metadata } from "next";
import type { JSX } from "react";
import { TimerPageBody } from "@/components/timer/timer-page-body.tsx";
import { TimerSetup } from "@/components/timer/timer-setup.tsx";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.setupTitle };

export default function TimerSetupPage(): JSX.Element {
  return (
    <TimerPageBody>
      <TimerSetup />
    </TimerPageBody>
  );
}
