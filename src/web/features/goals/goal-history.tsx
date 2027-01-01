"use client";

import { useTranslations } from "next-intl";
import { type JSX, useOptimistic } from "react";
import { setFinishDayAction } from "@/actions/features/passages/finish-day-actions.ts";
import { setTallyDayAction } from "@/actions/features/tallies/tally-actions.ts";
import type {
  GoalHistory as GoalHistoryData,
  HistoryChanges,
} from "@/domain/features/goals/goal-history.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { GoalHistoryPage } from "@/web/features/goals/goal-history-page.tsx";
import { markChange, withHistoryChange } from "@/web/features/goals/history-change.ts";
import { usePassageChanges } from "@/web/features/passages/use-passage-changes.ts";
import { useHabitMarks } from "@/web/features/streaks/use-habit-days.ts";
import { useAction } from "@/web/shared/use-action.ts";
import { dayName } from "@/web/shared/utils/calendar-days.ts";

/** Shows each correction at once, and takes it back if the site doesn't save it. */
function GoalHistory({ history: saved }: { readonly history: GoalHistoryData }): JSX.Element {
  const t = useTranslations();
  const [history, showChange] = useOptimistic(saved, withHistoryChange);
  const { goalId, today, habits, finished } = history;
  const { mark } = useHabitMarks();
  const { start: saveTally } = useAction(t("tallies.saveFailed"));
  const { start: saveFinishDay } = useAction(t("goalHistory.finishDayFailed"));
  const { runOn } = usePassageChanges(goalId);
  const changes: HistoryChanges = {
    markHabit: (id: TaskId, date: LocalDate, done: boolean): void => {
      const record = habits.find(({ habit }) => habit.id === id);
      const number = record?.habit.taskNumber ?? null;
      if (record === undefined || number === null) {
        return;
      }
      reportAsyncEventFailure(
        mark({ goalId, number, date, done }, today, () => {
          showChange(markChange(record, date, done));
        }),
      );
    },
    setTally: (id: TaskId, date: LocalDate, total: string): void => {
      saveTally(() => setTallyDayAction({ goalId, id, date, total }), {
        show: () => {
          showChange({ kind: "tally", id, date, total });
        },
        notice: t("tallies.saved"),
      });
    },
    finishOn: (id: TaskId, date: LocalDate): void => {
      const task = finished.find((each) => each.id === id);
      if (task === undefined) {
        return;
      }
      const { passageId } = task;
      saveFinishDay(() => setFinishDayAction({ goalId, passageId, id, date }), {
        show: () => {
          showChange({ kind: "finish", id, date });
        },
        notice: t("goalHistory.dayChanged", { text: task.text, day: dayName(date) }),
      });
    },
    putBack: (id: TaskId): void => {
      const task = finished.find((each) => each.id === id);
      if (task === undefined) {
        return;
      }
      reportAsyncEventFailure(
        runOn(
          task.passageId,
          { kind: "check", id, checkedOff: false },
          {
            show: () => {
              showChange({ kind: "put-back", id });
            },
            status: t("goalHistory.isBack", { text: task.text }),
          },
        ),
      );
    },
  };
  return <GoalHistoryPage history={history} changes={changes} />;
}

export { GoalHistory };
