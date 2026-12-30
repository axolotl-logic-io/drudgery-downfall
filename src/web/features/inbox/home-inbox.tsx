"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { markTaskPeriodAction } from "@/actions/features/streaks/streak-actions.ts";
import type { InboxTask, SnoozeChange } from "@/domain/features/inbox/inbox-task.ts";
import type { MoveGrimoire } from "@/domain/features/passages/move-choices.ts";
import { Inbox } from "@/web/features/inbox/inbox.tsx";
import { useInboxTasks } from "@/web/features/inbox/inbox-context.ts";
import { usePassageChangeAction } from "@/web/features/passages/use-passage-changes.ts";
import { useAction } from "@/web/shared/use-action.ts";

function HomeInbox({
  moveGrimoires,
}: {
  readonly moveGrimoires: readonly MoveGrimoire[];
}): JSX.Element {
  const t = useTranslations();
  const { tasks, showChange, unsnoozeAll } = useInboxTasks();
  const { run: mark } = useAction(t("home.markFailed"));
  const { run: checkOffOnce } = usePassageChangeAction();
  const changes = usePassageChangeAction();
  const { start, run } = useAction(t("inbox.failed"));

  function didCheckOff(task: InboxTask): Promise<boolean> {
    const address = { grimoireId: task.grimoire.id, number: task.taskNumber };
    const outcome = {
      show: (): void => {
        showChange({ kind: "check-off", ...address });
      },
    };
    if (task.kind === "recurring") {
      return mark(
        () => markTaskPeriodAction({ ...address, date: task.today, done: true }),
        outcome,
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
      tasks={tasks}
      moveGrimoires={moveGrimoires}
      changes={changes}
      onCheckOff={didCheckOff}
      onSnooze={snooze}
      onUnsnoozeAll={unsnoozeAll}
    />
  );
}

export { HomeInbox };
