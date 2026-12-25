"use client";

import { type JSX, useOptimistic } from "react";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Inbox } from "@/components/features/inbox/inbox.tsx";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { INBOX_COPY } from "@/copy/features/inbox/inbox.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type {
  InboxTask,
  SnoozeChange,
} from "@/domain/features/inbox/inbox-task.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import {
  type Feedback,
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/hooks/features/grimoires/use-grimoire-action.ts";
import { usePassageChangeAction } from "@/hooks/features/passages/use-passage-changes.ts";
import { useNotification } from "@/hooks/shared/use-notification.ts";
import { withInboxChange } from "@/rules/features/inbox/inbox.ts";

// The Inbox widget on Home. Checking off a task is its ordinary check-off, with
// its Undo. Snoozing one hides it from this user's Inbox alone.
function HomeInbox({
  tasks,
}: {
  readonly tasks: readonly InboxTask[];
}): JSX.Element {
  const [shown, showChange] = useOptimistic(tasks, withInboxChange);
  const notify = useNotification();
  const reportPlainly = useGrimoireActionNotification();
  const { start: mark } = useGrimoireAction(
    markTaskPeriodAction,
    HOME_COPY.markFailed,
  );
  const { run: changeTask, report } = usePassageChangeAction();
  const { start, run } = useGrimoireAction(
    changeSnoozesAction,
    INBOX_COPY.failed,
  );

  function checkOff(task: InboxTask): void {
    const address = { grimoireId: task.grimoire.id, number: task.number };
    const outcome = {
      savedStatus: PASSAGES_COPY.checkedOff,
      show: (): void => {
        showChange({ kind: "check-off", ...address });
      },
    };
    if (task.kind === "recurring") {
      mark(
        { ...address, date: task.today, done: true },
        { ...outcome, report },
      );
      return;
    }
    const { id, passageId } = task;
    reportAsyncEventFailure(
      changeTask(
        {
          grimoireId: address.grimoireId,
          passageId,
          change: { kind: "check", id, checkedOff: true },
        },
        outcome,
      ),
    );
  }

  function snooze({ grimoire, number, text }: InboxTask): void {
    const address = { grimoireId: grimoire.id, number };
    const change: SnoozeChange = { kind: "snooze", ...address, snoozed: true };
    const undo: SnoozeChange = { ...change, snoozed: false };
    start(change, {
      show: () => {
        showChange(change);
      },
      report: ({ problem }: Feedback<SavedAction>): void => {
        if (problem !== undefined) {
          notify(problem, { error: true });
          return;
        }
        notify(INBOX_COPY.snoozed(text), {
          action: {
            label: PASSAGES_COPY.undo,
            run: (): Promise<boolean> =>
              run(undo, {
                savedStatus: INBOX_COPY.unsnoozed(text),
                show: () => {
                  showChange(undo);
                },
                report: reportPlainly,
                reportsLate: true,
              }),
          },
        });
      },
    });
  }

  function unsnoozeAll(): void {
    const change: SnoozeChange = { kind: "unsnooze-all" };
    start(change, {
      savedStatus: INBOX_COPY.unsnoozedAll,
      show: () => {
        showChange(change);
      },
      report: reportPlainly,
    });
  }

  return (
    <Inbox
      tasks={shown}
      onCheckOff={checkOff}
      onSnooze={snooze}
      onUnsnoozeAll={unsnoozeAll}
    />
  );
}

export { HomeInbox };
