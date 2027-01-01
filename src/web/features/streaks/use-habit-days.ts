"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import type { Mark } from "@/web/features/streaks/mark.ts";
import { useAction } from "@/web/shared/use-action.ts";

/** Adds a time to one of a habit's last seven days, or takes one back. */
type MarkHabit = (change: Mark, show?: () => void) => Promise<boolean>;

type MarkDay = (date: LocalDate, done: boolean) => void;

/** The count shows each change, and the same buttons take it back, so a save says nothing. */
function useHabitMarks(): MarkHabit {
  const t = useTranslations();
  const { run } = useAction(t("home.markFailed"));
  return useCallback<MarkHabit>(
    (change, show) => run(() => markHabitDayAction(change), { show }),
    [run],
  );
}

/** The same for one habit on its own page. */
function useHabitDays(
  goalId: GoalId,
  number: number | null,
  show: (date: LocalDate, done: boolean) => void,
): MarkDay {
  const mark = useHabitMarks();
  return (date: LocalDate, done: boolean): void => {
    if (number !== null) {
      reportAsyncEventFailure(
        mark({ goalId, number, date, done }, () => {
          show(date, done);
        }),
      );
    }
  };
}

export type { MarkDay };
export { useHabitDays, useHabitMarks };
