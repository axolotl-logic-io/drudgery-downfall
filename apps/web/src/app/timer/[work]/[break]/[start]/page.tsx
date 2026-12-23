import type { Metadata } from "next";
import type { JSX } from "react";
import { TimerLinkTheme } from "@/components/features/appearance/timer-link-theme.tsx";
import {
  InvalidTimer,
  TimerDisplay,
} from "@/components/features/timer/timer-display.tsx";
import { TimerLayout } from "@/components/features/timer/timer-layout.tsx";
import { TimerSidePanel } from "@/components/features/timer/timer-side-panel.tsx";
import { TIMER_MODE_PARAM } from "@/constants/features/timer/timer.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { parseGlobalTimerSchedule } from "@/shared/text/timer/schedule.ts";
import { isTimerFocus } from "@/shared/text/timer/timer-mode.ts";
import {
  parseTimerTheme,
  TIMER_THEME_PARAM,
} from "@/shared/themes/theme-choice.ts";

export const metadata: Metadata = { title: TIMER_COPY.runningTitle };

export default async function GlobalTimerPage({
  params,
  searchParams,
}: PageProps<"/timer/[work]/[break]/[start]">): Promise<JSX.Element> {
  const schedule = parseGlobalTimerSchedule(await params);
  const query = await searchParams;
  const theme = parseTimerTheme(query[TIMER_THEME_PARAM]);
  const timerOnly = isTimerFocus(query[TIMER_MODE_PARAM]);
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
      {timerOnly && <TimerSidePanel />}
    </>
  );
}
