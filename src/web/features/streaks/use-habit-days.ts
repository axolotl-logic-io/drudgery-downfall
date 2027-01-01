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

interface HabitMarks {
  /** Adds a time to one of a habit's last seven days, or takes one back. */
  readonly mark: (change: Mark, today: LocalDate, show?: () => void) => Promise<boolean>;
  readonly busy: boolean;
}

interface HabitDays {
  readonly mark: (date: LocalDate, done: boolean) => void;
  readonly busy: boolean;
}

/** Each change opens a notification with an Undo button. */
function useHabitMarks(): HabitMarks {
  const t = useTranslations();
  const { run, busy } = useAction(t("home.markFailed"));
  const { noticeOf } = usePassageChangeAction();
  const mark = useCallback<HabitMarks["mark"]>(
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
  return { mark, busy };
}

/** The same for one habit on its own page. */
function useHabitDays(
  goalId: GoalId,
  number: number | null,
  today: LocalDate,
  show: (date: LocalDate, done: boolean) => void,
): HabitDays {
  const { mark, busy } = useHabitMarks();
  return {
    busy,
    mark: (date: LocalDate, done: boolean): void => {
      if (number !== null) {
        reportAsyncEventFailure(
          mark({ goalId, number, date, done }, today, () => {
            show(date, done);
          }),
        );
      }
    },
  };
}

export type { HabitDays };
export { useHabitDays, useHabitMarks };
