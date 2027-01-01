import type { CheckOffDay } from "@/domain/features/passages/item.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { FIRST_AIM, FIRST_DAYS } from "@/shared/constants/schedules.ts";
import { DAYS_PER_WEEK } from "@/shared/constants/time.ts";
import { addDays, dateMoment, laterDate } from "@/shared/local-date.ts";

type HabitAim = Pick<Task, "days" | "aimTimes" | "cadence">;

/** The schedule of a new item, unless someone chooses another. */
function firstSchedule(kind: PassageKind): Schedule {
  return { days: FIRST_DAYS[kind], ...(kind === "habit" && { aim: FIRST_AIM }) };
}

function scheduleOf({
  recurring,
  days,
  aimTimes,
  cadence,
}: HabitAim & Pick<Task, "recurring">): Schedule {
  return { days, ...(recurring && { aim: { times: aimTimes, cadence } }) };
}

function isSameSchedule(one: Schedule, other: Schedule): boolean {
  return (
    one.days.join() === other.days.join() &&
    one.aim?.times === other.aim?.times &&
    one.aim?.cadence === other.aim?.cadence
  );
}

/** Monday is 1 and Sunday is 7. */
function weekdayNumber(date: LocalDate): number {
  return dateMoment(date).getUTCDay() || DAYS_PER_WEEK;
}

function isPossibleDay(days: readonly number[], date: LocalDate): boolean {
  return days.includes(weekdayNumber(date));
}

/** How many of the dates from `first` up to, but not on, `end` are possible. */
function possibleDays(days: readonly number[], first: LocalDate, end: LocalDate): number {
  let count = 0;
  for (let date = first; date < end; date = addDays(date, 1)) {
    if (isPossibleDay(days, date)) {
      count += 1;
    }
  }
  return count;
}

function timesFrom(
  checkOffs: readonly CheckOffDay[],
  first: LocalDate,
  last: LocalDate = first,
): number {
  return checkOffs.reduce(
    (sum, { date, times }) => (date >= first && date <= last ? sum + times : sum),
    0,
  );
}

/**
 * A habit is in the Inbox on its days until its aim is met. One that was done
 * today waits for its next day, unless its aim is for each day.
 */
function isHabitDue(
  {
    days,
    aimTimes,
    cadence,
    timesToday,
    timesInPeriod,
  }: HabitAim & Pick<Task, "timesToday" | "timesInPeriod">,
  today: LocalDate,
): boolean {
  return (
    isPossibleDay(days, today) &&
    timesInPeriod < aimTimes &&
    (cadence === "daily" || timesToday === 0)
  );
}

/** A task is in the Inbox from the first of its days until it is done. */
function isTaskDue(days: readonly number[], since: LocalDate, today: LocalDate): boolean {
  const lastWeek = addDays(today, 1 - DAYS_PER_WEEK);
  return possibleDays(days, laterDate(since, lastWeek), addDays(today, 1)) > 0;
}

/** A habit after someone does it once more on a date, or takes one time back. */
function withTime<Habit extends Pick<Task, "aimTimes" | "timesToday" | "timesInPeriod">>(
  habit: Habit,
  { isAdded, isToday }: { readonly isAdded: boolean; readonly isToday: boolean },
): Habit & Pick<Task, "timesToday" | "timesInPeriod" | "checkedOff"> {
  const step = isAdded ? 1 : -1;
  const timesInPeriod = Math.max(0, habit.timesInPeriod + step);
  return {
    ...habit,
    timesToday: isToday ? Math.max(0, habit.timesToday + step) : habit.timesToday,
    timesInPeriod,
    checkedOff: timesInPeriod >= habit.aimTimes,
  };
}

export type { HabitAim };
export {
  firstSchedule,
  isHabitDue,
  isPossibleDay,
  isSameSchedule,
  isTaskDue,
  possibleDays,
  scheduleOf,
  timesFrom,
  weekdayNumber,
  withTime,
};
