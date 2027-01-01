"use client";

import { useTranslations } from "next-intl";
import { type JSX, useOptimistic } from "react";
import type { HabitGoal } from "@/domain/features/streaks/habit-goal.ts";
import type { StreakTaskPassages } from "@/domain/features/streaks/streak-task-passages.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { withMark } from "@/rules/features/streaks/streaks.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { EmptyText } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { useSettling } from "@/web/base/use-hydrated.ts";
import { HomeTaskAdd } from "@/web/features/passages/home-task-add.tsx";
import { usePassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";
import { GoalHabits } from "@/web/features/streaks/goal-habits.tsx";
import type { Mark } from "@/web/features/streaks/mark.ts";
import { useHabitMarks } from "@/web/features/streaks/use-habit-days.ts";

function marked(goals: readonly HabitGoal[], change: Mark): readonly HabitGoal[] {
  return goals.map((each) => {
    if (each.goal.id !== change.goalId) {
      return each;
    }
    return {
      ...each,
      habits: each.habits.map((record) =>
        record.habit.taskNumber === change.number ? withMark(record, change, each.today) : record,
      ),
    };
  });
}

function HabitsWidget({
  goals,
  taskPassages,
}: {
  readonly goals: readonly HabitGoal[];
  readonly taskPassages: StreakTaskPassages;
}): JSX.Element {
  const t = useTranslations();
  const [shown, showMark] = useOptimistic(goals, marked);
  const settling = useSettling();
  const { mark } = useHabitMarks();
  const changes = usePassageChangeAction();
  function addTime(change: Mark, today: LocalDate): void {
    reportAsyncEventFailure(
      mark(change, today, () => {
        showMark(change);
      }),
    );
  }
  return (
    <Stack gap={4} className="@container" data-settling={settling}>
      {shown.length === 0 && (
        <EmptyText>
          {taskPassages.choices.length > 0
            ? t("home.noTasks", { button: t("home.addTask") })
            : t("home.noGoals", { page: t("goalsPage.name"), newGoal: t("newGoal.open") })}
        </EmptyText>
      )}
      {shown.map((goal) => (
        <GoalHabits goal={goal} key={goal.goal.id} onMark={addTime} />
      ))}
      {shown.length > 0 && <p className="text-xs text-muted">{t("home.habitsKey")}</p>}
      <HomeTaskAdd action={changes} passages={taskPassages} />
    </Stack>
  );
}

export { HabitsWidget };
