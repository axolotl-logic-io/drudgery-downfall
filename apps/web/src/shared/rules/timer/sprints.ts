import type { TimerSchedule } from "@/domain/features/timer/schedule.ts";
import type { FollowedTimer } from "@/domain/features/timer/sprints.ts";

function isSameSchedule(a: TimerSchedule, b: TimerSchedule): boolean {
  return (
    a.startMs === b.startMs &&
    a.workMinutes === b.workMinutes &&
    a.breakMinutes === b.breakMinutes
  );
}

// Two days cover today's writing in any time zone, including long days
// when clocks go back. A stopped schedule may still be rejoined in the
// same cycle, so its history stays for that length of time as well.
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const HISTORY_MS: number = 2 * DAY_MS;

function changeFollowedTimer(
  timers: readonly FollowedTimer[],
  schedule: TimerSchedule | undefined,
  at: number,
): readonly FollowedTimer[] {
  const latest = timers.at(-1);
  const active = activeTimer(timers);
  if (
    (active === undefined && schedule === undefined) ||
    (active !== undefined &&
      schedule !== undefined &&
      isSameSchedule(active, schedule))
  ) {
    return timers;
  }
  const changedAt = Math.max(at, latest?.untilMs ?? latest?.fromMs ?? at);
  const history = timers.flatMap((timer) => {
    const untilMs = timer.untilMs ?? changedAt;
    const cycle =
      (timer.schedule.workMinutes + timer.schedule.breakMinutes) * MINUTE_MS;
    if (untilMs + cycle <= changedAt - HISTORY_MS || untilMs <= timer.fromMs) {
      return [];
    }
    return [{ ...timer, untilMs }];
  });
  if (schedule === undefined) {
    return history;
  }
  return [...history, { schedule, fromMs: changedAt }];
}

function activeTimer(
  timers: readonly FollowedTimer[],
): TimerSchedule | undefined {
  const latest = timers.at(-1);
  if (latest?.untilMs === undefined) {
    return latest?.schedule;
  }
  return undefined;
}

export { activeTimer, changeFollowedTimer, isSameSchedule };
