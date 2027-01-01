import type { Passage, PassageId } from "@/domain/features/passages/passage.ts";
import type { Task, TaskId } from "@/domain/features/passages/task.ts";
import type { HabitRecord } from "@/domain/features/streaks/habit-goal.ts";
import type { Tally, TallyDay } from "@/domain/features/tallies/tally.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";

interface FinishedTask extends Pick<Task, "id" | "text"> {
  readonly passageId: PassageId;
  readonly finishedOn: LocalDate;
}

/** The words written in an essay each day, or the references marked in a Zotero List. */
interface WritingRecord {
  readonly passage: Passage;
  readonly days: readonly TallyDay[];
}

/** Everything that was done for a goal, by the calendar of the goal's owner. */
interface GoalHistory {
  readonly goalId: GoalId;
  readonly today: LocalDate;
  readonly habits: readonly HabitRecord[];
  readonly tallies: readonly Tally[];
  readonly writing: readonly WritingRecord[];
  readonly finished: readonly FinishedTask[];
}

/** The ways to correct a goal's history. */
interface HistoryChanges {
  /** Adds one time to a day of a habit, or takes one back. */
  readonly markHabit: (id: TaskId, date: LocalDate, done: boolean) => void;
  readonly setTally: (id: TaskId, date: LocalDate, total: string) => void;
  readonly finishOn: (id: TaskId, date: LocalDate) => void;
  /** Puts a finished task back with the tasks to do. */
  readonly putBack: (id: TaskId) => void;
}

export type { FinishedTask, GoalHistory, HistoryChanges, WritingRecord };
