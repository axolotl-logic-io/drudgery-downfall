"use client";

import { useTranslations } from "next-intl";
import {
  type JSX,
  type MouseEvent,
  type ReactNode,
  useOptimistic,
} from "react";
import { changeSnoozesAction } from "@/actions/features/inbox/snooze-actions.ts";
import { Button } from "@/client/base/button.tsx";
import { Icon } from "@/client/base/icon.tsx";
import {
  useGrimoireAction,
  useGrimoireActionNotification,
} from "@/client/features/grimoires/use-grimoire-action.ts";
import {
  InboxContext,
  useInboxTasks,
} from "@/client/features/inbox/inbox-context.ts";
import { useNextFocus } from "@/client/shared/use-next-focus.ts";
import type {
  InboxTask,
  SnoozeChange,
} from "@/domain/features/inbox/inbox-task.ts";
import { awakeTasks, withInboxChange } from "@/rules/features/inbox/inbox.ts";

// The Inbox's list and its card's header show the same unsaved changes.
function InboxTasks({
  tasks,
  children,
}: {
  readonly tasks: readonly InboxTask[];
  readonly children: ReactNode;
}): JSX.Element {
  const t = useTranslations();
  const [shown, showChange] = useOptimistic(tasks, withInboxChange);
  const report = useGrimoireActionNotification();
  const { start } = useGrimoireAction(changeSnoozesAction, t("inbox.failed"));

  function unsnoozeAll(): void {
    const change: SnoozeChange = { kind: "unsnooze-all" };
    start(change, {
      show: () => {
        showChange(change);
      },
      report,
    });
  }

  return (
    <InboxContext value={{ tasks: shown, showChange, unsnoozeAll }}>
      {children}
    </InboxContext>
  );
}

function UnsnoozeTasks(): JSX.Element {
  const t = useTranslations();
  const { tasks, unsnoozeAll } = useInboxTasks();
  const focusNext = useNextFocus();
  const count = tasks.length - awakeTasks(tasks).length;
  function unsnooze({ currentTarget }: MouseEvent<HTMLButtonElement>): void {
    const card = currentTarget.closest("section");
    focusNext(() => card?.querySelector<HTMLElement>("input"));
    unsnoozeAll();
  }
  return (
    <Button variant="link" size="sm" disabled={count === 0} onClick={unsnooze}>
      <Icon name="unsnooze" size="choice" />
      {t("inbox.unsnoozeTasks", { count })}
    </Button>
  );
}

export { InboxTasks, UnsnoozeTasks };
