import { z } from "zod";
import { LONGEST_MINUTES } from "@/constants/features/timer/timer.ts";

const INSTANT_MS = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);

const MINUTES = z.coerce.number().int().min(1).max(LONGEST_MINUTES);

const PERIOD_LENGTHS: {
  readonly workMinutes: typeof MINUTES;
  readonly breakMinutes: typeof MINUTES;
} = { workMinutes: MINUTES, breakMinutes: MINUTES };

const SCHEDULE = z
  .object({
    ...PERIOD_LENGTHS,
    startMs: INSTANT_MS,
  })
  .readonly();
type TimerSchedule = z.infer<typeof SCHEDULE>;

const DURATIONS = z.object(PERIOD_LENGTHS).readonly();
type TimerDurations = z.infer<typeof DURATIONS>;

interface TimerPhase {
  readonly kind: "work" | "break";
  readonly startMs: number;
  readonly remainingMs: number;
  readonly elapsedFraction: number;
}

export type { TimerDurations, TimerPhase, TimerSchedule };
export { DURATIONS, INSTANT_MS, SCHEDULE };
