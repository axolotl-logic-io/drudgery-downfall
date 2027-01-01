import type { CheckOffDay } from "@/domain/features/passages/item.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";

/** A habit, with what someone needs to see and change its last seven days. */
interface HabitRecord {
  readonly habit: Task;
  /** The day that it became a habit. */
  readonly since: LocalDate;
  /** The days to show on which it was done, oldest first. */
  readonly days: readonly CheckOffDay[];
}

interface HabitGoal {
  readonly goal: { readonly id: GoalId; readonly name: string };
  readonly today: LocalDate;
  readonly habits: readonly HabitRecord[];
}

export type { HabitGoal, HabitRecord };
