import type { Metadata } from "next";
import type { JSX } from "react";
import { OwnTimer } from "@/client/features/timer/own-timer.tsx";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.title };

export default function TimerPage(): JSX.Element {
  return <OwnTimer />;
}
