import type { CheckOffDay } from "@/domain/features/passages/item.ts";
import type { HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { Cadence, DayMark, MarkChange } from "@/domain/features/streaks/streaks.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { isPossibleDay, timesFrom, withTime } from "@/rules/features/schedules/schedule.ts";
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

/** The check-offs since the start of the period that the earliest of the last days is in. */
function recentCheckOffs(
  cadence: Cadence,
  checkOffs: readonly CheckOffDay[],
  today: LocalDate,
  dayCount: number,
): readonly CheckOffDay[] {
  const start = periodOf(addDays(today, 1 - dayCount), cadence);
  return checkOffs.filter(({ date }) => date >= start);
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

export { addPeriods, dayMark, latestDate, periodOf, recentCheckOffs, withMark };
