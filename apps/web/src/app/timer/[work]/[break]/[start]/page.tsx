import type { Metadata } from "next";
import type { JSX } from "react";
import {
  InvalidTimer,
  TimerDisplay,
} from "@/components/timer/timer-display.tsx";
import { TimerLayout } from "@/components/timer/timer-layout.tsx";
import { TimerSidePanel } from "@/components/timer/timer-side-panel.tsx";
import { parseTimerTheme, TIMER_THEME_PARAM } from "@/themes/theme-choice.ts";
import { TimerLinkTheme } from "@/themes/timer-link-theme.tsx";
import {
  parseGlobalTimerSchedule,
  TIMER_MODE_PARAM,
  TIMER_ONLY_VALUE,
} from "@/timer/schedule.ts";
import { TIMER_COPY } from "@/ui/copy/timer.ts";

export const metadata: Metadata = { title: TIMER_COPY.runningTitle };

export default async function GlobalTimerPage({
  params,
  searchParams,
}: PageProps<"/timer/[work]/[break]/[start]">): Promise<JSX.Element> {
  const schedule = parseGlobalTimerSchedule(await params);
  const query = await searchParams;
  const theme = parseTimerTheme(query[TIMER_THEME_PARAM]);
  // The Focus Timer hides the site header and trail.
  const timerOnly = query[TIMER_MODE_PARAM] === TIMER_ONLY_VALUE;
  let display = <InvalidTimer />;
  if (schedule !== undefined) {
    display = <TimerDisplay schedule={schedule} />;
  }
  return (
    <>
      <TimerLayout running={schedule !== undefined} focus={timerOnly}>
        {theme !== undefined && <TimerLinkTheme theme={theme} />}
        {display}
      </TimerLayout>
      {timerOnly && <TimerSidePanel kind="site-timer" />}
    </>
  );
}
