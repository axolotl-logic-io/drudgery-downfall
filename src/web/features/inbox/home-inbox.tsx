"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import {
  incrementTallyAction,
  undoIncrementAction,
} from "@/actions/features/tallies/tally-actions.ts";
import type { InboxItem, InboxTask, SnoozeChange } from "@/domain/features/inbox/inbox-item.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { SavedTallyDay } from "@/domain/features/tallies/tally.ts";
import { Inbox } from "@/web/features/inbox/inbox.tsx";
import { useInboxItems } from "@/web/features/inbox/inbox-context.ts";
import { passageName } from "@/web/features/passages/item-words.ts";
import { usePassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";
import { useHabitMarks } from "@/web/features/streaks/use-habit-days.ts";
import { type ActionNotice, useAction } from "@/web/shared/use-action.ts";

function snoozeOf(item: InboxItem, snoozed: boolean): SnoozeChange {
  const { goal } = item;
  return "task" in item
    ? { kind: "snooze", goalId: goal.id, id: item.id, snoozed }
    : { kind: "snooze-passage", goalId: goal.id, id: item.id, snoozed };
}

function HomeInbox({ moveGoals }: { readonly moveGoals: readonly MoveGoal[] }): JSX.Element {
  const t = useTranslations();
  const { items, showChange, unsnoozeAll } = useInboxItems();
  const { mark } = useHabitMarks();
  const { run: checkOffOnce } = usePassageChangeAction();
  const changes = usePassageChangeAction();
  const { start, run } = useAction(t("inbox.failed"));
  const { start: startCount, run: runCount } = useAction(t("tallies.saveFailed"));

  function didFinish({ kind, id, goal, passage, today, task }: InboxTask): Promise<boolean> {
    function show(): void {
      showChange({ kind: "done", id });
    }
    if (kind === "habit" && task.taskNumber !== null) {
      const change = { goalId: goal.id, number: task.taskNumber, date: today, done: true };
      return mark(change, today, show);
    }
    return checkOffOnce(
      {
        goalId: goal.id,
        passageId: passage.id,
        change: { kind: "check", id, checkedOff: true },
      },
      { show },
    );
  }

  function count({ id, goal }: InboxTask, amount: string): void {
    const address = { goalId: goal.id, id, amount };
    startCount(() => incrementTallyAction(address), {
      show: () => {
        showChange({ kind: "done", id });
      },
      notice: ({ date }: SavedTallyDay): ActionNotice => ({
        message: t("tallies.saved"),
        undo: (): Promise<boolean> =>
          runCount(() => undoIncrementAction({ ...address, date }), {
            notice: t("passages.undoneChange"),
          }),
      }),
    });
  }

  function snooze(item: InboxItem): void {
    const text = "task" in item ? item.task.text : passageName(t, item.passage);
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
      changes={changes}
      onDone={didFinish}
      onCount={count}
      onSnooze={snooze}
      onUnsnoozeAll={unsnoozeAll}
    />
  );
}

export { HomeInbox };
