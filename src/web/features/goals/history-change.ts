import type { GoalHistory } from "@/domain/features/goals/goal-history.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { timesFrom } from "@/rules/features/schedules/schedule.ts";
import { withMark } from "@/rules/features/streaks/streaks.ts";
import { withTallyChange } from "@/web/features/tallies/tally.ts";

/**
 * One correction. Each gives the result and not the difference, so a history
 * that has the correction already stays the same.
 */
type HistoryChange =
  | {
      readonly kind: "mark";
      readonly id: TaskId;
      readonly date: LocalDate;
      /** How many times the day has after the correction. */
      readonly times: number;
    }
  | {
      readonly kind: "tally";
      readonly id: TaskId;
      readonly date: LocalDate;
      readonly total: string;
    }
  | { readonly kind: "finish"; readonly id: TaskId; readonly date: LocalDate }
  | { readonly kind: "put-back"; readonly id: TaskId };

/** Adds one time to a day of a habit, or takes one back. */
function markChange(
  { habit: { id }, days }: HabitRecord,
  date: LocalDate,
  done: boolean,
): HistoryChange {
  return { kind: "mark", id, date, times: timesFrom(days, date) + (done ? 1 : -1) };
}

function withTimes(
  record: HabitRecord,
  { date, times }: { readonly date: LocalDate; readonly times: number },
  today: LocalDate,
): HabitRecord {
  const before = timesFrom(record.days, date);
  return before === times ? record : withMark(record, { date, done: times > before }, today);
}

/** The history after someone corrects it. */
function withHistoryChange(history: GoalHistory, change: HistoryChange): GoalHistory {
  const { today, habits, finished } = history;
  const { kind, id } = change;
  switch (kind) {
    case "mark":
      return {
        ...history,
        habits: habits.map((record) =>
          record.habit.id === id ? withTimes(record, change, today) : record,
        ),
      };
    case "tally":
      return {
        ...history,
        ...withTallyChange(history, id, { kind: "set", date: change.date, total: change.total }),
      };
    case "finish":
      return {
        ...history,
        finished: finished.map((task) =>
          task.id === id ? { ...task, finishedOn: change.date } : task,
        ),
      };
    default:
      return { ...history, finished: finished.filter((task) => task.id !== id) };
  }
}

export type { HistoryChange };
export { markChange, withHistoryChange };
