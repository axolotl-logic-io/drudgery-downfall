import type { CheckOffDay } from "@/domain/features/passages/item.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";

/** A habit, with what someone needs to see and change its last seven days. */
interface HabitRecord {
  readonly habit: Task;
  /** The day that it became a habit. */
  readonly since: LocalDate;
  /** Its check-offs since `earlier.before`, oldest first. */
  readonly days: readonly CheckOffDay[];
  readonly earlier: EarlierStreak;
}

/** The part of a streak that ended just before the listed check-offs. */
interface EarlierStreak {
  readonly before: LocalDate;
  readonly length: number;
}

interface HabitGoal {
  readonly goal: { readonly id: GoalId; readonly name: string };
  readonly today: LocalDate;
  readonly habits: readonly HabitRecord[];
}

export type { EarlierStreak, HabitGoal, HabitRecord };
