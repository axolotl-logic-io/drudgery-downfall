import { z } from "zod";
import {
  GLOBAL_START_MS,
  LONGEST_MINUTES,
} from "@/constants/features/timer/timer.ts";

interface TimerSchedule {
  readonly workMinutes: number;
  readonly breakMinutes: number;
  readonly startMs: number;
}

const INSTANT_MS = z
  .number()
  .int()
  .min(GLOBAL_START_MS)
  .max(Number.MAX_SAFE_INTEGER);

// A period's length: a whole number of minutes from 1 up to LONGEST_MINUTES.
const MINUTES = z.coerce.number().int().min(1).max(LONGEST_MINUTES);

// The durations a schedule is set up with, without its start.
type TimerDurations = Pick<TimerSchedule, "workMinutes" | "breakMinutes">;

const PERIOD_LENGTHS: Record<keyof TimerDurations, typeof MINUTES> = {
  workMinutes: MINUTES,
  breakMinutes: MINUTES,
};

const SCHEDULE: z.ZodType<TimerSchedule> = z.object({
  ...PERIOD_LENGTHS,
  // Milliseconds since the Unix epoch, a whole number from 0.
  startMs: INSTANT_MS,
});

const DURATIONS: z.ZodType<TimerDurations> = z.object(PERIOD_LENGTHS);

// Where a timer is at one instant: when its phase began, how long is left,
// and how much has passed, from 0 up to but not including 1. A schedule
// that starts further ahead than START_CLOCK_SKEW_MS has no phase yet.
type TimerPhase =
  | {
      readonly kind: "work" | "break";
      readonly startMs: number;
      readonly remainingMs: number;
      readonly elapsedFraction: number;
    }
  | { readonly kind: "not-started" };

export type { TimerDurations, TimerPhase, TimerSchedule };
export { DURATIONS, INSTANT_MS, SCHEDULE };
