import type { Route } from "next";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { TIMER_PATH } from "@/shared/constants/timer.ts";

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
