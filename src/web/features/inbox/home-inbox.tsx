"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import type {
  InboxHabit,
  InboxItem,
  InboxTask,
  SnoozeChange,
} from "@/domain/features/inbox/inbox-item.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Inbox, type InboxChoices } from "@/web/features/inbox/inbox.tsx";
import { useInboxItems } from "@/web/features/inbox/inbox-context.ts";
import { itemText } from "@/web/features/inbox/item-text.ts";
import { usePassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";
import { useHabitMarks } from "@/web/features/streaks/use-habit-days.ts";
import { useAction } from "@/web/shared/use-action.ts";

function snoozeOf(item: InboxItem, snoozed: boolean): SnoozeChange {
  const { goal } = item;
  return item.kind === "essay"
    ? { kind: "snooze-passage", goalId: goal.id, id: item.id, snoozed }
    : { kind: "snooze", goalId: goal.id, id: item.id, snoozed };
}

function HomeInbox({ moveGoals, taskPassages }: InboxChoices): JSX.Element {
  const t = useTranslations();
  const { items, showChange, unsnoozeAll } = useInboxItems();
  const mark = useHabitMarks();
  const { run: checkOffOnce } = usePassageChangeAction();
  const changes = usePassageChangeAction();
  const { start, run } = useAction(t("inbox.failed"));

  function checkOff({ id, goal, passage }: InboxTask): Promise<boolean> {
    return checkOffOnce(
      {
        goalId: goal.id,
        passageId: passage.id,
        change: { kind: "check", id, checkedOff: true },
      },
      {
        show: () => {
          showChange({ kind: "check", id });
        },
      },
    );
  }

  function markDay({ id, goal, habit, today }: InboxHabit, date: LocalDate, done: boolean): void {
    if (habit.taskNumber !== null) {
      reportAsyncEventFailure(
        mark({ goalId: goal.id, number: habit.taskNumber, date, done }, today, () => {
          showChange({ kind: "mark", id, date, done });
        }),
      );
    }
  }

  function snooze(item: InboxItem): void {
    const text = itemText(t, item);
    const change = snoozeOf(item, true);
    const undo = snoozeOf(item, false);
    start(() => changeSnoozesAction(change), {
      show: () => {
        showChange(change);
      },
      notice: {
        message: t("inbox.snoozed", { text }),
        undo: (): Promise<boolean> =>
          run(() => changeSnoozesAction(undo), {
            show: () => {
              showChange(undo);
            },
            notice: t("inbox.unsnoozed", { text }),
          }),
      },
    });
  }

  return (
    <Inbox
      items={items}
      moveGoals={moveGoals}
      taskPassages={taskPassages}
      changes={changes}
      onCheck={checkOff}
      onMark={markDay}
      onSnooze={snooze}
      onUnsnoozeAll={unsnoozeAll}
    />
  );
}

export { HomeInbox };
