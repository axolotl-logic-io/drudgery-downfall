import { GLOBAL_START_MS } from "@/constants/features/timer/timer.ts";
import {
  DURATIONS,
  SCHEDULE,
  type TimerDurations,
  type TimerSchedule,
} from "@/domain/features/timer/schedule.ts";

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

// Durations as a request or storage holds them, or undefined unless both
// are lengths a timer can run.
function parseTimerDurations(value: unknown): TimerDurations | undefined {
  return DURATIONS.safeParse(value).data;
}

export { parseGlobalTimerSchedule, parseTimerDurations, parseTimerSchedule };
