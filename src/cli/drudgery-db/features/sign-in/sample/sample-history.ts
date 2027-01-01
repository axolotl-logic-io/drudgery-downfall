import { isPossibleDay } from "@/rules/features/schedules/schedule.ts";
import { MINUTES_PER_HOUR, MS_PER_HOUR, MS_PER_MINUTE } from "@/shared/constants/time.ts";
import { addDays, localDate, startOfDate } from "@/shared/local-date.ts";
import type { Phases } from "./sample-goal.ts";

interface PastDay {
  readonly age: number;
  readonly times: number;
}

// Half a time is already due at the start, so the misses don't all come first.
const DUE_AT_START = 0.5;
// Keeps a sum of fractions such as 0.9 from ending just below a whole number.
const ROUNDING = 1e-9;
const MINUTES_BETWEEN_TIMES = 95;
// The time of day differs a little from day to day.
const MINUTES_LATER_EACH_DAY = 17;

interface SampleClock {
  readonly now: Date;
  readonly timeZone: string;
}

/** Spreads the times over the possible days before today, oldest first. */
function pastDays(
  { now, timeZone }: SampleClock,
  {
    days,
    phases,
    ended = 0,
  }: {
    readonly days: readonly number[];
    readonly phases: Phases;
    /** The age of the day that the goal ended. */
    readonly ended?: number | undefined;
  },
): readonly PastDay[] {
  const today = localDate(now, timeZone);
  const made: PastDay[] = [];
  let due = DUE_AT_START;
  for (let age = phases[0].from; age > ended; age -= 1) {
    if (isPossibleDay(days, addDays(today, -age))) {
      due += phases.findLast(({ from }) => from >= age)?.perDay ?? 0;
      const times = Math.floor(due + ROUNDING);
      due -= times;
      if (times > 0) {
        made.push({ age, times });
      }
    }
  }
  return made;
}

/** The age of the last possible day that is at least this old. */
function possibleAge({ now, timeZone }: SampleClock, days: readonly number[], age: number): number {
  const today = localDate(now, timeZone);
  let possible = age;
  while (!isPossibleDay(days, addDays(today, -possible))) {
    possible += 1;
  }
  return possible;
}

/** A moment on a day before today. */
function pastMoment(
  { now, timeZone }: SampleClock,
  age: number,
  { hour, turn = 0 }: { readonly hour: number; readonly turn?: number },
): Date {
  const start = startOfDate(addDays(localDate(now, timeZone), -age), timeZone);
  const minutes =
    turn * MINUTES_BETWEEN_TIMES + ((age * MINUTES_LATER_EACH_DAY) % MINUTES_PER_HOUR);
  return new Date(start.getTime() + hour * MS_PER_HOUR + minutes * MS_PER_MINUTE);
}

export type { SampleClock };
export { pastDays, pastMoment, possibleAge };
