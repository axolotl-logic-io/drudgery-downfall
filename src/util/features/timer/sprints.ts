import { MS_PER_DAY, MS_PER_MINUTE } from "@/constants/shared/time.ts";
import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { FollowedTimer } from "@/domain/features/timer/sprints.ts";

function isSameSchedule(a: TimerSchedule, b: TimerSchedule): boolean {
  return (
    a.startMs === b.startMs &&
    a.workMinutes === b.workMinutes &&
    a.breakMinutes === b.breakMinutes
  );
}

const HISTORY_MS: number = 2 * MS_PER_DAY;

function changeMs(timers: readonly FollowedTimer[], at: number): number {
  const latest = timers.at(-1);
  return Math.max(at, latest?.untilMs ?? latest?.fromMs ?? at);
}

function stopFollowedTimer(
  timers: readonly FollowedTimer[],
  at: number,
): readonly FollowedTimer[] {
  const changedAt = changeMs(timers, at);
  return timers.flatMap((timer) => {
    const untilMs = timer.untilMs ?? changedAt;
    const cycle =
      (timer.schedule.workMinutes + timer.schedule.breakMinutes) *
      MS_PER_MINUTE;
    if (untilMs + cycle <= changedAt - HISTORY_MS || untilMs <= timer.fromMs) {
      return [];
    }
    return [{ ...timer, untilMs }];
  });
}

function activeTimer(
  timers: readonly FollowedTimer[],
): TimerSchedule | undefined {
  const latest = timers.at(-1);
  return latest?.untilMs === undefined ? latest?.schedule : undefined;
}

function changeFollowedTimer(
  timers: readonly FollowedTimer[],
  schedule: TimerSchedule,
  at: number,
): readonly FollowedTimer[] {
  const active = activeTimer(timers);
  if (active !== undefined && isSameSchedule(active, schedule)) {
    return timers;
  }
  return [
    ...stopFollowedTimer(timers, at),
    { schedule, fromMs: changeMs(timers, at) },
  ];
}

export { activeTimer, changeFollowedTimer, isSameSchedule, stopFollowedTimer };
