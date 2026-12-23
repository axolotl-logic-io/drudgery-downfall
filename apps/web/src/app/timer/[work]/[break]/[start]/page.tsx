import type { Metadata } from "next";
import type { JSX } from "react";
import {
  InvalidTimer,
  TimerDisplay,
} from "@/components/features/timer/timer-display.tsx";
import { TimerLinkPage } from "@/components/features/timer/timer-link-page.tsx";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { parseGlobalTimerSchedule } from "@/util/features/timer/timer-path.ts";

export const metadata: Metadata = { title: TIMER_COPY.runningTitle };

export default async function GlobalTimerPage({
  params,
  searchParams,
}: PageProps<"/timer/[work]/[break]/[start]">): Promise<JSX.Element> {
  const schedule = parseGlobalTimerSchedule(await params);
  const display =
    schedule === undefined ? (
      <InvalidTimer />
    ) : (
      <TimerDisplay schedule={schedule} />
    );
  return (
    <TimerLinkPage query={await searchParams} running={schedule !== undefined}>
      {display}
    </TimerLinkPage>
  );
}
