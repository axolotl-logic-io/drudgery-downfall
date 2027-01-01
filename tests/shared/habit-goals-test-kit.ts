import type { HomeItems } from "@/domain/features/home/home-items.ts";
import type { HabitGoal } from "@/domain/features/streaks/habit-goal.ts";
import { habitOf } from "@/rules/features/home/home-items.ts";

/** The habits of each active goal that has some. */
function habitGoals({ goals, tasks, records }: HomeItems): readonly HabitGoal[] {
  return goals
    .map((goal) => ({
      goal: { id: goal.id, name: goal.name },
      today: goal.today,
      habits: tasks
        .filter(({ goalId, recurring }) => goalId === goal.id && recurring)
        .map((task) =>
          habitOf(
            task,
            goal,
            records.find(({ id }) => id === task.id),
          ),
        ),
    }))
    .filter(({ habits }) => habits.length > 0);
}

export { habitGoals };
