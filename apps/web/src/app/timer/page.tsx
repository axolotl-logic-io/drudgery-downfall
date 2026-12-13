import type { Metadata } from "next";
import type { JSX } from "react";
import { CurrentTimerPage } from "@/components/timer/current-timer-page.tsx";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.title };

export default function TimerPage(): JSX.Element {
  return <CurrentTimerPage />;
}
