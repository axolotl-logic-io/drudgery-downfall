import { MENU_MINUTES } from "@/constants/features/timer/timer.ts";
import { MS_PER_MINUTE, MS_PER_SECOND } from "@/constants/shared/time.ts";
import type {
  TimerPhase,
  TimerSchedule,
} from "@/domain/features/timer/schedule.ts";

function timeIntoCycle(schedule: TimerSchedule, elapsedMs: number): number {
  const cycleMs =
    (schedule.workMinutes + schedule.breakMinutes) * MS_PER_MINUTE;
  return Math.max(elapsedMs, 0) % cycleMs;
}

function timerPhaseAt(schedule: TimerSchedule, nowMs: number): TimerPhase {
  const workMs = schedule.workMinutes * MS_PER_MINUTE;
  const breakMs = schedule.breakMinutes * MS_PER_MINUTE;
  const elapsedMs = nowMs - schedule.startMs;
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

function sprintStartMs(
  schedule: TimerSchedule,
  nowMs: number,
): number | undefined {
  if (nowMs < schedule.startMs) {
    return undefined;
  }
  return nowMs - timeIntoCycle(schedule, nowMs - schedule.startMs);
}

function msUntilNextSecond(schedule: TimerSchedule, nowMs: number): number {
  const elapsedMs = Math.max(nowMs - schedule.startMs, 0);
  return MS_PER_SECOND - (elapsedMs % MS_PER_SECOND);
}

function menuMinutes(
  period: keyof typeof MENU_MINUTES,
  ...extra: readonly number[]
): readonly number[] {
  const { [period]: offered } = MENU_MINUTES;
  return [...new Set([...offered, ...extra])].toSorted((a, b) => a - b);
}

export { menuMinutes, msUntilNextSecond, sprintStartMs, timerPhaseAt };
