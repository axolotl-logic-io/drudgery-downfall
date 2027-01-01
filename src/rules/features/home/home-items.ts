import type {
  HomeGoal,
  HomeItems,
  HomeTask,
  ItemRecord,
} from "@/domain/features/home/home-items.ts";
import type { CheckOffDay } from "@/domain/features/passages/item.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { HabitGoal } from "@/domain/features/streaks/habit-goal.ts";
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

function habitOf(
  task: HomeTask,
  { today, timeZone }: HomeGoal,
  record: ItemRecord | undefined,
): {
  readonly habit: Task;
  readonly since: LocalDate;
  readonly checkOffs: readonly CheckOffDay[];
} {
  const checkOffs = checkOffDays(record, today);
  return {
    habit: shownTask(task, checkOffs, today),
    since: latestDate([task.createdAt, task.recurringSince], timeZone),
    checkOffs,
  };
}

/** The habits of each active goal that has some, for the Habits widget. */
function habitGoals({ goals, tasks, records }: HomeItems): readonly HabitGoal[] {
  const recordOf = new Map(records.map((record) => [record.id, record]));
  return goals
    .map((goal) => ({
      goal: { id: goal.id, name: goal.name },
      today: goal.today,
      habits: tasks
        .filter(({ goalId, recurring }) => goalId === goal.id && recurring)
        .map((task) => {
          const { habit, since, checkOffs } = habitOf(task, goal, recordOf.get(task.id));
          return {
            habit,
            since,
            ...recentCheckOffs(habit, checkOffs, goal.today, STREAK_TABLE_DAYS),
          };
        }),
    }))
    .filter(({ habits }) => habits.length > 0);
}

export { habitGoals, habitOf, shownTask };
