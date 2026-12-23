// A timer schedule: work and break periods that repeat forever from a fixed
// start instant. A schedule is immutable and is all a timer link holds, so
// a viewer using the link's schedule follows those same periods. The phase is
// worked out from the time elapsed since the start, never from counted
// ticks, so a refresh, a late join or a sleeping device shows the current
// phase without replaying the ones it missed.

import { MENU_MINUTES } from "@/constants/features/timer/timer.ts";
import { MS_PER_MINUTE, MS_PER_SECOND } from "@/constants/shared/time.ts";
import type {
  TimerPhase,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";

// How far ahead of the viewer's clock a start may be and still count as
// started now, for two devices whose clocks disagree a little. A start
// further ahead is a link to a schedule that hasn't begun, which a timer
// doesn't support.
const START_CLOCK_SKEW_MS: number = MS_PER_MINUTE;

function timeIntoCycle(schedule: TimerSchedule, elapsedMs: number): number {
  const cycleMs =
    (schedule.workMinutes + schedule.breakMinutes) * MS_PER_MINUTE;
  return Math.max(elapsedMs, 0) % cycleMs;
}

// Where schedule is at nowMs. The work period runs from each cycle's start
// up to, not including, its length; the break runs from there up to, not
// including, the next cycle.
function timerPhaseAt(schedule: TimerSchedule, nowMs: number): TimerPhase {
  const workMs = schedule.workMinutes * MS_PER_MINUTE;
  const breakMs = schedule.breakMinutes * MS_PER_MINUTE;
  const elapsedMs = nowMs - schedule.startMs;
  if (elapsedMs < -START_CLOCK_SKEW_MS) {
    return { kind: "not-started" };
  }
  const intoCycle = timeIntoCycle(schedule, elapsedMs);
  const cycleStartMs = Math.max(schedule.startMs, nowMs) - intoCycle;
  if (intoCycle < workMs) {
    return {
      kind: "work",
      startMs: cycleStartMs,
      remainingMs: workMs - intoCycle,
      elapsedFraction: intoCycle / workMs,
    };
  }
  const intoBreak = intoCycle - workMs;
  return {
    kind: "break",
    startMs: cycleStartMs + workMs,
    remainingMs: breakMs - intoBreak,
    elapsedFraction: intoBreak / breakMs,
  };
}

// The start of the work period at nowMs, or the preceding work period
// when nowMs falls in a break.
function sprintStartMs(
  schedule: TimerSchedule,
  nowMs: number,
): number | undefined {
  if (nowMs < schedule.startMs) {
    return undefined;
  }
  return nowMs - timeIntoCycle(schedule, nowMs - schedule.startMs);
}

// How long until the phase at nowMs next shows a different whole second.
function msUntilNextSecond(schedule: TimerSchedule, nowMs: number): number {
  // Every period is a whole number of minutes, so its seconds line up
  // with the schedule's start. A future start keeps the one-second retry.
  const elapsedMs = Math.max(nowMs - schedule.startMs, 0);
  return MS_PER_SECOND - (elapsedMs % MS_PER_SECOND);
}

// The presets and any extra lengths for a period, shortest first.
function menuMinutes(
  period: keyof typeof MENU_MINUTES,
  ...extra: readonly number[]
): readonly number[] {
  const { [period]: offered } = MENU_MINUTES;
  return [...new Set([...offered, ...extra])].toSorted((a, b) => a - b);
}

export { menuMinutes, msUntilNextSecond, sprintStartMs, timerPhaseAt };
