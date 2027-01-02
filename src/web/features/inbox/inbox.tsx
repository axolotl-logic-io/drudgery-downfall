"use client";

import { useTranslations } from "next-intl";
import { type ComponentProps, type JSX, useRef, useState } from "react";
import type { InboxHabit, InboxItem, InboxTask } from "@/domain/features/inbox/inbox-item.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Task, TaskChange } from "@/domain/features/passages/task.ts";
import { awakeItems, itemsByGoal } from "@/rules/features/inbox/inbox.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { EmptyText } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { useSettling } from "@/web/base/use-hydrated.ts";
import { NoActiveGoals } from "@/web/features/goals/no-active-goals.tsx";
import { mainControl, snoozeControl } from "@/web/features/inbox/inbox-context.ts";
import { SuggestionsTable } from "@/web/features/inbox/suggestions-table.tsx";
import { changeStatus } from "@/web/features/passages/change-status.ts";
import type { TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import { TaskDialogs } from "@/web/features/passages/task-dialogs.tsx";
import { useKeptFocus } from "@/web/features/passages/use-kept-focus.ts";
import { type PassageChangeAction, runIn } from "@/web/features/passages/use-passage-changes.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

const NO_CONTENTS: readonly Task[] = [];

interface InboxDialog {
  readonly item: InboxHabit | InboxTask;
  readonly choice: TaskDialogChoice;
}

/** What someone can choose from in the Inbox's dialogs. */
interface InboxChoices {
  /** The active goals. */
  readonly moveGoals: readonly MoveGoal[];
}

function EmptyInbox({
  hasSnoozed,
  hasGoals,
  onUnsnoozeAll,
}: {
  readonly hasSnoozed: boolean;
  readonly hasGoals: boolean;
  readonly onUnsnoozeAll: () => void;
}): JSX.Element {
  const t = useTranslations();
  return (
    <Stack gap={2} align="start">
      {hasGoals ? (
        <EmptyText>{t("inbox.empty")}</EmptyText>
      ) : (
        <EmptyText>
          <NoActiveGoals /> {t("inbox.noGoals")}
        </EmptyText>
      )}
      {hasSnoozed && (
        <Button variant="secondary" size="sm" onClick={onUnsnoozeAll}>
          {t("inbox.unsnoozeAll")}
        </Button>
      )}
      {hasGoals && !hasSnoozed && <EmptyText>{t("home.noTasks")}</EmptyText>}
    </Stack>
  );
}

function Inbox({
  items,
  moveGoals,
  changes: { run, busy },
  onCheck,
  onMark,
  onSnooze,
  onUnsnoozeAll,
}: InboxChoices &
  Pick<ComponentProps<typeof SuggestionsTable>, "onMark"> & {
    readonly items: readonly InboxItem[];
    readonly changes: Pick<PassageChangeAction, "run" | "busy">;
    readonly onCheck: (item: InboxTask) => Promise<boolean>;
    readonly onSnooze: (item: InboxItem) => void;
    readonly onUnsnoozeAll: () => void;
  }): JSX.Element {
  const t = useTranslations();
  const settling = useSettling();
  const goals = itemsByGoal(awakeItems(items));
  const [firstGoal] = goals;
  const hasGoals = moveGoals.length > 0;
  // In the order that people see them, so the focus moves to a neighbor.
  const awake = goals.flatMap((goal) => goal.items);
  const rootRef = useRef<HTMLDivElement>(null);
  const [dialog, setDialog] = useState<InboxDialog | undefined>();
  const focusNext = useNextFocus();
  const keepFocus = useKeptFocus(() => rootRef.current);
  function focusAfter(item: InboxItem, control: "main" | "snooze"): void {
    const index = awake.indexOf(item);
    const next = awake[index + 1] ?? awake[index - 1];
    focusNext(() => {
      const { current: root } = rootRef;
      if (next === undefined) {
        return root;
      }
      return control === "main" ? mainControl(root, next.id) : snoozeControl(root, next.id);
    });
  }
  function didSave(item: InboxHabit | InboxTask, change: TaskChange): Promise<boolean> {
    if (change.kind === "check" && item.kind === "task") {
      focusAfter(item, "main");
      return onCheck(item);
    }
    keepFocus(change);
    const { goal, passage } = item;
    return runIn(goal.id, run)(passage.id, change, {
      status: changeStatus(t, change, passage.type),
    });
  }
  function open(item: InboxHabit | InboxTask, choice: TaskDialogChoice): void {
    setDialog({ item, choice });
  }
  function snooze(item: InboxItem): void {
    focusAfter(item, "snooze");
    onSnooze(item);
  }
  function unsnoozeAll(): void {
    focusNext(() => mainControl(rootRef.current));
    onUnsnoozeAll();
  }
  return (
    <div
      ref={rootRef}
      className="@container flex flex-col gap-4"
      data-settling={settling}
      tabIndex={-1}
    >
      {firstGoal === undefined ? (
        <EmptyInbox hasGoals={hasGoals} hasSnoozed={items.length > 0} onUnsnoozeAll={unsnoozeAll} />
      ) : (
        <SuggestionsTable
          goals={goals}
          today={firstGoal.today}
          busy={busy}
          onMark={onMark}
          onSave={didSave}
          onOpen={open}
          onSnooze={snooze}
        />
      )}
      {dialog !== undefined && (
        <TaskDialogs
          dialog={dialog.choice}
          passage={dialog.item.passage}
          goalHref={goalPath(dialog.item.goal.id)}
          contents={NO_CONTENTS}
          goalId={dialog.item.goal.id}
          moveGoals={moveGoals}
          changes={{ runOn: runIn(dialog.item.goal.id, run), busy }}
          onSave={(change: TaskChange): Promise<boolean> => didSave(dialog.item, change)}
          fallback={rootRef}
          onClosed={(): void => {
            setDialog(undefined);
          }}
        />
      )}
    </div>
  );
}

export type { InboxChoices };
export { Inbox };
