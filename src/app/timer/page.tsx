import type { Metadata } from "next";
import type { JSX } from "react";
import { OwnTimer } from "@/components/features/timer/own-timer.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.title };

export default function TimerPage(): JSX.Element {
  return <OwnTimer />;
}
