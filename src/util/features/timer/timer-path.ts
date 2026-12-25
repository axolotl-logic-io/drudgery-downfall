import type { Route } from "next";
import { TIMER_PATH } from "@/constants/features/timer/timer.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";

// The key that tells schedule from any other. No page has this path.
function timerPath({
  workMinutes,
  breakMinutes,
  startMs,
}: TimerSchedule): Route {
  return `${TIMER_PATH}/${workMinutes}/${breakMinutes}/${startMs}`;
}

// The mode query value that asks for the Focus Timer.
const TIMER_ONLY_VALUE = "focus";

// Whether a mode query asks for the Focus Timer, which hides the site header
// and trail. The timer pages and the header read it from the same query.
function isTimerFocus(mode: string | string[] | undefined): boolean {
  return mode === TIMER_ONLY_VALUE;
}

export { isTimerFocus, TIMER_ONLY_VALUE, timerPath };
