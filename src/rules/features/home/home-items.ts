import type { HomeGoal, HomeTask, ItemRecord } from "@/domain/features/home/home-items.ts";
import type { CheckOffDay } from "@/domain/features/passages/item.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { timesFrom } from "@/rules/features/schedules/schedule.ts";
import { latestDate, periodOf, recentCheckOffs } from "@/rules/features/streaks/streaks.ts";
import { STREAK_TABLE_DAYS } from "@/shared/constants/streaks.ts";
import { addDays } from "@/shared/local-date.ts";

/** A record's days, oldest first. */
function checkOffDays(record: ItemRecord | undefined, today: LocalDate): readonly CheckOffDay[] {
  return (record?.ages ?? [])
    .map((age, place) => ({ date: addDays(today, -age), times: record?.times[place] ?? 0 }))
    .toReversed();
}

/** A task as the rest of the site shows it, with the counts that Home read. */
function shownTask(
  { goalId, passage, checkedOffOn, recurringSince, scheduledSince, ...task }: HomeTask,
  checkOffs: readonly CheckOffDay[],
  today: LocalDate,
): Task {
  if (!task.recurring) {
    return { ...task, timesToday: 0, timesInPeriod: 0 };
  }
  const timesInPeriod = timesFrom(checkOffs, periodOf(today, task.cadence), today);
  return {
    ...task,
    timesToday: timesFrom(checkOffs, today),
    timesInPeriod,
    checkedOff: timesInPeriod >= task.aimTimes,
  };
}

/** A habit with its last seven days. */
function habitOf(
  task: HomeTask,
  { today, timeZone }: HomeGoal,
  record: ItemRecord | undefined,
): HabitRecord {
  const checkOffs = checkOffDays(record, today);
  const habit = shownTask(task, checkOffs, today);
  return {
    habit,
    since: latestDate([task.createdAt, task.recurringSince], timeZone),
    days: recentCheckOffs(task.cadence, checkOffs, today, STREAK_TABLE_DAYS),
  };
}

export { habitOf, shownTask };
