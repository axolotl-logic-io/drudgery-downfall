import { useEffect, useState } from "react";
import type { TimerPhase, TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { systemNowMs } from "@/shared/clock.ts";
import { msUntilNextSecond, timerPhaseAt } from "@/shared/features/timer/schedule.ts";
import { useIsHydrated } from "@/web/base/use-hydrated.ts";
import { whenPageShown } from "@/web/shared/page-shown.ts";

interface TimerNow {
  readonly now: number;
  readonly phase: TimerPhase;
}

/** Follows a timer. Without a schedule, nothing runs. */
function useTimerNow(schedule: TimerSchedule | undefined): TimerNow | undefined {
  const [now, setNow] = useState<number | undefined>();
  const { workMinutes, breakMinutes, startMs } = schedule ?? {};
  useEffect(() => {
    if (workMinutes === undefined || breakMinutes === undefined || startMs === undefined) {
      return undefined;
    }
    const periods = { workMinutes, breakMinutes, startMs };
    let timeout: ReturnType<typeof setTimeout> | undefined;
    function tick(): void {
      clearTimeout(timeout);
      const time = systemNowMs();
      setNow(time);
      timeout = setTimeout(tick, msUntilNextSecond(periods, time));
    }
    tick();
    const stopListening = whenPageShown(tick);
    return (): void => {
      clearTimeout(timeout);
      stopListening();
    };
  }, [workMinutes, breakMinutes, startMs]);
  if (now === undefined || schedule === undefined) {
    return undefined;
  }
  return { now, phase: timerPhaseAt(schedule, now) };
}

/**
 * Gives the time to show: this device's own, or, until it reads its clock, the
 * time when the server rendered the page. That way, the page's HTML already has
 * the countdown. A page shown on a later visit may be old, so it waits for the
 * clock.
 */
function useShownTime(
  schedule: TimerSchedule | undefined,
  time: TimerNow | undefined,
  renderedAt: number | undefined,
): TimerNow | undefined {
  const isHydrated = useIsHydrated();
  const [firstTime] = useState(isHydrated ? undefined : renderedAt);
  if (time !== undefined || schedule === undefined || firstTime === undefined) {
    return time;
  }
  return { now: firstTime, phase: timerPhaseAt(schedule, firstTime) };
}

export { useShownTime, useTimerNow };
