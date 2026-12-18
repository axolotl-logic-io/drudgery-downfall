import type { Metadata } from "next";
import type { JSX } from "react";
import { TimerLinkTheme } from "@/client/features/appearance/timer-link-theme.tsx";
import {
  InvalidTimer,
  TimerDisplay,
} from "@/client/features/timer/timer-display.tsx";
import { TimerSidePanel } from "@/client/features/timer/timer-side-panel.tsx";
import {
  parseGlobalTimerSchedule,
  TIMER_MODE_PARAM,
  TIMER_ONLY_VALUE,
} from "@/shared/domain/timer/schedule.ts";
import { TIMER_COPY } from "@/shared/presentation/copy/timer.ts";
import {
  parseTimerTheme,
  TIMER_THEME_PARAM,
} from "@/shared/presentation/themes/theme-choice.ts";
import { TimerLayout } from "@/shared/presentation/timer/timer-layout.tsx";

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
