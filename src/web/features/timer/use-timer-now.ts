import { useEffect, useState } from "react";
import type { TimerPhase, TimerSchedule } from "@/domain/features/timer/schedule.ts";
import { systemNowMs } from "@/shared/clock.ts";
import { msUntilNextSecond, timerPhaseAt } from "@/shared/features/timer/schedule.ts";
import { whenPageShown } from "@/web/shared/page-shown.ts";

interface TimerNow {
  readonly now: number;
  readonly phase: TimerPhase;
}

function useTimerNow(schedule: TimerSchedule): TimerNow | undefined {
  const [now, setNow] = useState<number | undefined>();
  const { workMinutes, breakMinutes, startMs } = schedule;
  useEffect(() => {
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
  if (now === undefined) {
    return undefined;
  }
  return { now, phase: timerPhaseAt(schedule, now) };
}

export { useTimerNow };
