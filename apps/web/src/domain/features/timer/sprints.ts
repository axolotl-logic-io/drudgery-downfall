import { z } from "zod";
import {
  INSTANT_MS,
  SCHEDULE,
  type TimerSchedule,
} from "@/domain/features/timer/schedule.ts";

const FOLLOWED_TIMER = z
  .object({
    schedule: SCHEDULE,
    fromMs: INSTANT_MS,
    untilMs: INSTANT_MS.optional(),
  })
  .readonly();
type FollowedTimer = z.infer<typeof FOLLOWED_TIMER>;

const FOLLOWED_TIMERS = z.array(FOLLOWED_TIMER).refine((timers) =>
  timers.every(({ fromMs, untilMs }, index) => {
    if (untilMs !== undefined && untilMs <= fromMs) {
      return false;
    }
    if (index === 0) {
      return true;
    }
    const previousEnd = timers.at(index - 1)?.untilMs;
    return previousEnd !== undefined && previousEnd <= fromMs;
  }),
);

interface Sprint {
  readonly startMs: number;
  readonly schedule: TimerSchedule;
  readonly words: number;
  readonly writtenToday: boolean;
}

interface SprintWords {
  readonly timeZone: string;
  readonly msUntilNextDay: number;
  readonly sprints: readonly Sprint[];
}

export type { FollowedTimer, Sprint, SprintWords };
export { FOLLOWED_TIMERS };
