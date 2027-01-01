"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { markHabitDayAction } from "@/actions/features/streaks/streak-actions.ts";
import type { SavedPassageChange } from "@/domain/features/passages/task.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { usePassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";
import type { Mark } from "@/web/features/streaks/mark.ts";
import { type ActionNotice, useAction } from "@/web/shared/use-action.ts";
import { dayName } from "@/web/shared/utils/calendar-days.ts";

/** Adds a time to one of a habit's last seven days, or takes one back. */
type MarkHabit = (change: Mark, today: LocalDate, show?: () => void) => Promise<boolean>;

type MarkDay = (date: LocalDate, done: boolean) => void;

/** Each change opens a notification with an Undo button. */
function useHabitMarks(): MarkHabit {
  const t = useTranslations();
  const { run } = useAction(t("home.markFailed"));
  const { noticeOf } = usePassageChangeAction();
  return useCallback<MarkHabit>(
    (change, today, show) => {
      const words = change.done ? "schedule.timeAdded" : "schedule.timeTaken";
      const status: string =
        change.date === today ? t(words) : t(`${words}On`, { day: dayName(change.date) });
      return run(() => markHabitDayAction(change), {
        show,
        notice: (saved: SavedPassageChange): ActionNotice => noticeOf(status, saved),
      });
    },
    [noticeOf, run, t],
  );
}

/** The same for one habit on its own page. */
function useHabitDays(
  goalId: GoalId,
  number: number | null,
  today: LocalDate,
  show: (date: LocalDate, done: boolean) => void,
): MarkDay {
  const mark = useHabitMarks();
  return (date: LocalDate, done: boolean): void => {
    if (number !== null) {
      reportAsyncEventFailure(
        mark({ goalId, number, date, done }, today, () => {
          show(date, done);
        }),
      );
    }
  };
}

export type { MarkDay };
export { useHabitDays, useHabitMarks };
