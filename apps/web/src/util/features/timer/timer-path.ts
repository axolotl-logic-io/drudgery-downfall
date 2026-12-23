import type { Route } from "next";
import {
  GLOBAL_START_MS,
  TIMER_PATH,
} from "@/constants/features/timer/timer.ts";
import {
  SCHEDULE,
  type TimerSchedule,
} from "@/domain/features/timer/schedule.ts";

// The link that opens schedule.
function timerPath({
  workMinutes,
  breakMinutes,
  startMs,
}: TimerSchedule): Route {
  return `${TIMER_PATH}/${workMinutes}/${breakMinutes}/${startMs}`;
}

const DIGITS = /^\d{1,15}$/u;

// The schedule a link's path segments name, or undefined unless they are
// a work length and a break length of whole minutes a timer can run and a
// start, all written in digits. Leading zeros are allowed. Anything else,
// such as a missing, zero, negative, fractional or non-numeric value, or a
// length too long for the timer to work out, names no schedule.
function parseTimerSchedule(segments: {
  readonly work: unknown;
  readonly break: unknown;
  readonly start: unknown;
}): TimerSchedule | undefined {
  const values = [segments.work, segments.break, segments.start];
  if (
    !values.every((value) => typeof value === "string" && DIGITS.test(value))
  ) {
    return undefined;
  }
  return SCHEDULE.safeParse({
    workMinutes: segments.work,
    breakMinutes: segments.break,
    startMs: Number(segments.start),
  }).data;
}

function parseGlobalTimerSchedule(
  segments: Parameters<typeof parseTimerSchedule>[0],
): TimerSchedule | undefined {
  const schedule = parseTimerSchedule(segments);
  if (schedule?.startMs === GLOBAL_START_MS) {
    return schedule;
  }
  return undefined;
}

// The mode query value that asks for the Focus Timer.
const TIMER_ONLY_VALUE = "focus";

// Whether a mode query asks for the Focus Timer, which hides the site header
// and trail. The timer pages and the header read it from the same query.
function isTimerFocus(mode: string | string[] | undefined): boolean {
  return mode === TIMER_ONLY_VALUE;
}

export {
  isTimerFocus,
  parseGlobalTimerSchedule,
  parseTimerSchedule,
  timerPath,
};
