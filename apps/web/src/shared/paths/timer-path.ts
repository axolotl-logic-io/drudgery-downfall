import type { Route } from "next";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";

// The link that opens schedule.
function timerPath({
  workMinutes,
  breakMinutes,
  startMs,
}: TimerSchedule): Route {
  return `/timer/${workMinutes}/${breakMinutes}/${startMs}`;
}

export { timerPath };
