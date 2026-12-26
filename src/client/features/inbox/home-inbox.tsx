"use client";

import { useTranslations } from "next-intl";
import { type JSX, useOptimistic } from "react";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import {
  type Feedback,
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/client/features/grimoires/use-grimoire-action.ts";
import { Inbox } from "@/client/features/inbox/inbox.tsx";
import { usePassageChangeAction } from "@/client/features/passages/use-passage-changes.ts";
import { useNotification } from "@/client/shared/use-notification.ts";
import type {
  InboxTask,
  SnoozeChange,
} from "@/domain/features/inbox/inbox-task.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import type { SavedAction } from "@/domain/shared/action-result.ts";
import { withInboxChange } from "@/rules/features/inbox/inbox.ts";

function HomeInbox({
  tasks,
  moveGrimoires,
}: {
  readonly tasks: readonly InboxTask[];
  readonly moveGrimoires: readonly MoveGrimoire[];
}): JSX.Element {
  const t = useTranslations();
  const [shown, showChange] = useOptimistic(tasks, withInboxChange);
  const notify = useNotification();
  const reportPlainly = useGrimoireActionNotification();
  const { run: mark } = useGrimoireAction(
    markTaskPeriodAction,
    t("home.markFailed"),
  );
  const { run: checkOffOnce, report } = usePassageChangeAction();
  const changes = usePassageChangeAction();
  const { start, run } = useGrimoireAction(
    changeSnoozesAction,
    t("inbox.failed"),
  );

  function didCheckOff(task: InboxTask): Promise<boolean> {
    const address = { grimoireId: task.grimoire.id, number: task.taskNumber };
    const outcome = {
      savedStatus: t("passages.checkedOff"),
      show: (): void => {
        showChange({ kind: "check-off", ...address });
      },
    };
    if (task.kind === "recurring") {
      return mark(
        { ...address, date: task.today, done: true },
        { ...outcome, report },
      );
    }
    return checkOffOnce(
      {
        grimoireId: address.grimoireId,
        passageId: task.passage.id,
        change: { kind: "check", id: task.id, checkedOff: true },
      },
      outcome,
    );
  }

  function snooze({ grimoire, taskNumber, text }: InboxTask): void {
    const address = { grimoireId: grimoire.id, number: taskNumber };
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
        notify(t("inbox.snoozed", { text }), {
          action: {
            label: t("passages.undo"),
            run: (): Promise<boolean> =>
              run(undo, {
                savedStatus: t("inbox.unsnoozed", { text }),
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
      savedStatus: t("inbox.unsnoozedAll"),
      show: () => {
        showChange(change);
      },
      report: reportPlainly,
    });
  }

  return (
    <Inbox
      tasks={shown}
      moveGrimoires={moveGrimoires}
      changes={changes}
      onCheckOff={didCheckOff}
      onSnooze={snooze}
      onUnsnoozeAll={unsnoozeAll}
    />
  );
}

export { HomeInbox };
