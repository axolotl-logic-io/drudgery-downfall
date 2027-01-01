import type { CheckOffDay } from "@/domain/features/passages/item.ts";
import type { EarlierStreak, HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { Cadence, DayMark, MarkChange } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import {
  type HabitAim,
  isPossibleDay,
  timesFrom,
  withTime,
} from "@/rules/features/schedules/schedule.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";
import { addDays, dateMoment, localDate } from "@/shared/local-date.ts";
import { utcDate } from "@/shared/utc-date.ts";

const YEAR_AND_MONTH: number = "YYYY-MM".length;

function periodOf(date: LocalDate, cadence: Cadence): LocalDate {
  if (cadence === "weekly") {
    const dayBefore = dateMoment(addDays(date, -1));
    return addDays(date, -dayBefore.getUTCDay());
  }
  if (cadence === "monthly") {
    return `${date.slice(0, YEAR_AND_MONTH)}-01`;
  }
  return date;
}

function addPeriods(date: LocalDate, cadence: Cadence, count: number): LocalDate {
  if (cadence === "weekly") {
    return addDays(periodOf(date, cadence), count * DAYS_PER_WEEK);
  }
  if (cadence === "monthly") {
    const first = dateMoment(periodOf(date, cadence));
    first.setUTCMonth(first.getUTCMonth() + count);
    return utcDate(first);
  }
  return addDays(date, count);
}

/** The date of the latest of some moments. */
function latestDate(moments: readonly (Date | null | undefined)[], timeZone: string): LocalDate {
  const latest = Math.max(...moments.flatMap((moment) => moment?.getTime() ?? []));
  return localDate(new Date(latest), timeZone);
}

/**
 * How many days, weeks or months in a row a habit reached its aim. The current
 * one counts once the aim is met, and doesn't end the streak before then. A day
 * that isn't one of the habit's days doesn't end it either.
 */
function streakLength(
  { days, aimTimes, cadence }: HabitAim,
  checkOffs: readonly CheckOffDay[],
  today: LocalDate,
  earlier?: EarlierStreak,
): number {
  const start = earlier?.before ?? checkOffs[0]?.date ?? today;
  let count = 0;
  let period = periodOf(today, cadence);
  let next = addPeriods(period, cadence, 1);
  while (next > start) {
    const last = addDays(next, -1);
    if (timesFrom(checkOffs, period, last) >= aimTimes) {
      count += 1;
    } else if (last < today) {
      const isSkipped = cadence === "daily" && days.length > 0 && !isPossibleDay(days, period);
      if (!isSkipped) {
        return count;
      }
    }
    next = period;
    period = addPeriods(period, cadence, -1);
  }
  return count + (earlier?.length ?? 0);
}

/** The first day of the period that the earliest of the last days is in. */
function windowStart(today: LocalDate, cadence: Cadence, dayCount: number): LocalDate {
  return periodOf(addDays(today, 1 - dayCount), cadence);
}

/** Splits all of a habit's check-offs into the ones to list and an earlier streak. */
function recentCheckOffs(
  aim: HabitAim,
  checkOffs: readonly CheckOffDay[],
  today: LocalDate,
  dayCount: number,
): Pick<HabitRecord, "days" | "earlier"> {
  const before = windowStart(today, aim.cadence, dayCount);
  const old = checkOffs.filter(({ date }) => date < before);
  return {
    days: checkOffs.filter(({ date }) => date >= before),
    earlier: { before, length: streakLength(aim, old, before) },
  };
}

function dayMark(
  { habit: { days }, since, days: checkOffs }: HabitRecord,
  date: LocalDate,
  today: LocalDate,
): DayMark {
  if (timesFrom(checkOffs, date) > 0) {
    return "done";
  }
  if (date < since) {
    return "unadded";
  }
  if (!isPossibleDay(days, date)) {
    return "unscheduled";
  }
  return date === today ? "pending" : "missed";
}

function withMark(
  record: HabitRecord,
  { date, done }: Omit<MarkChange, "number">,
  today: LocalDate,
): HabitRecord {
  const times = Math.max(0, timesFrom(record.days, date) + (done ? 1 : -1));
  const days = [...record.days.filter((day) => day.date !== date), { date, times }]
    .filter((day) => day.times > 0)
    .toSorted((one, other) => one.date.localeCompare(other.date));
  const { cadence } = record.habit;
  if (periodOf(date, cadence) !== periodOf(today, cadence)) {
    return { ...record, days };
  }
  const habit = withTime(record.habit, { isAdded: done, isToday: date === today });
  return { ...record, days, habit };
}

export {
  addPeriods,
  dayMark,
  latestDate,
  periodOf,
  recentCheckOffs,
  streakLength,
  windowStart,
  withMark,
};
