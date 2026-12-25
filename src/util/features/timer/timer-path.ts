import type { Route } from "next";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";

function timerPath({
  workMinutes,
  breakMinutes,
  startMs,
}: TimerSchedule): Route {
  return `${TIMER_PATH}/${workMinutes}/${breakMinutes}/${startMs}`;
}

const TIMER_ONLY_VALUE = "focus";

function isTimerFocus(mode: string | string[] | undefined): boolean {
  return mode === TIMER_ONLY_VALUE;
}

export { isTimerFocus, TIMER_ONLY_VALUE, timerPath };
