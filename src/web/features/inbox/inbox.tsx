"use client";

import { useTranslations } from "next-intl";
import { type JSX, useRef, useState } from "react";
import type { InboxItem, InboxTask } from "@/domain/features/inbox/inbox-item.ts";
import type { MoveGoal } from "@/domain/features/passages/move-choices.ts";
import type { Task, TaskChange } from "@/domain/features/passages/task.ts";
import { awakeItems, withInboxChange } from "@/rules/features/inbox/inbox.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { Button } from "@/web/base/button.tsx";
import { EmptyText } from "@/web/base/form-message.tsx";
import { ReorderableList } from "@/web/base/reorderable-list.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { FIRST_CONTROL } from "@/web/features/inbox/inbox-context.ts";
import { InboxRow, type TaskHandlers } from "@/web/features/inbox/inbox-row.tsx";
import { changeStatus } from "@/web/features/passages/change-status.ts";
import type { TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import { TaskDialogs } from "@/web/features/passages/task-dialogs.tsx";
import type { Refuse } from "@/web/features/passages/task-draft.ts";
import { useKeptFocus } from "@/web/features/passages/use-kept-focus.ts";
import { type PassageChangeAction, runIn } from "@/web/features/passages/use-passage-changes.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

const NO_CONTENTS: readonly Task[] = [];

interface InboxDialog {
  readonly item: InboxTask;
  readonly choice: TaskDialogChoice;
}

function Inbox({
  items,
  moveGoals,
  changes: { run, busy },
  onDone,
  onCount,
  onSnooze,
  onUnsnoozeAll,
}: Pick<TaskHandlers, "onCount"> & {
  readonly items: readonly InboxItem[];
  readonly moveGoals: readonly MoveGoal[];
  readonly changes: Pick<PassageChangeAction, "run" | "busy">;
  readonly onDone: (item: InboxTask) => Promise<boolean>;
  readonly onSnooze: (item: InboxItem) => void;
  readonly onUnsnoozeAll: () => void;
}): JSX.Element {
  const t = useTranslations();
  const awake = awakeItems(items);
  const rootRef = useRef<HTMLDivElement>(null);
  const [dialog, setDialog] = useState<InboxDialog | undefined>();
  const focusNext = useNextFocus();
  const keepFocus = useKeptFocus(() => rootRef.current);
  function focusAfter(item: InboxItem, control: "[data-snooze]" | ":is(input, a, button)"): void {
    const index = awake.indexOf(item);
    const next = awake[index + 1] ?? awake[index - 1];
    focusNext(() =>
      next === undefined
        ? rootRef.current
        : rootRef.current?.querySelector<HTMLElement>(
            `[data-reorder-item="${next.id}"] ${control}`,
          ),
    );
  }
  function didSave(item: InboxTask, change: TaskChange, refuse?: Refuse): Promise<boolean> {
    if (change.kind === "check") {
      // A habit stays until its aim is met, and keeps the focus.
      if (withInboxChange([item], { kind: "done", id: item.id }).length === 0) {
        focusAfter(item, ":is(input, a, button)");
      }
      return onDone(item);
    }
    keepFocus(change);
    const { goal, passage } = item;
    return runIn(goal.id, run)(passage.id, change, {
      status: changeStatus(t, change, passage.type),
      formProblem: refuse,
    });
  }
  function count(item: InboxTask, amount: string): void {
    focusAfter(item, ":is(input, a, button)");
    onCount(item, amount);
  }
  function snooze(item: InboxItem): void {
    focusAfter(item, "[data-snooze]");
    onSnooze(item);
  }
  function unsnoozeAll(): void {
    focusNext(() => rootRef.current?.querySelector<HTMLElement>(FIRST_CONTROL));
    onUnsnoozeAll();
  }
  return (
    <div ref={rootRef} tabIndex={-1}>
      {awake.length === 0 ? (
        <Stack gap={2} align="start">
          <EmptyText>{t("inbox.empty")}</EmptyText>
          {items.length > 0 && (
            <Button variant="secondary" size="sm" onClick={unsnoozeAll}>
              {t("inbox.unsnoozeAll")}
            </Button>
          )}
        </Stack>
      ) : (
        <ReorderableList
          label={t("home.widgets.inbox.name")}
          className="flex min-w-0 flex-col divide-y divide-line-row"
        >
          {awake.map((item) => (
            <InboxRow
              key={item.id}
              item={item}
              busy={busy}
              onSave={(change: TaskChange, refuse?: Refuse): Promise<boolean> =>
                "task" in item ? didSave(item, change, refuse) : Promise.resolve(false)
              }
              onOpen={(choice: TaskDialogChoice): void => {
                if ("task" in item) {
                  setDialog({ item, choice });
                }
              }}
              onCount={count}
              onSnooze={snooze}
            />
          ))}
        </ReorderableList>
      )}
      {dialog !== undefined && (
        <TaskDialogs
          dialog={dialog.choice}
          passage={dialog.item.passage}
          passageHref={goalPath(dialog.item.goal.id, dialog.item.passage.id)}
          contents={NO_CONTENTS}
          goalId={dialog.item.goal.id}
          moveGoals={moveGoals}
          changes={{ runOn: runIn(dialog.item.goal.id, run), busy }}
          onSave={(change: TaskChange, refuse?: Refuse): Promise<boolean> =>
            didSave(dialog.item, change, refuse)
          }
          fallback={rootRef}
          onClosed={(): void => {
            setDialog(undefined);
          }}
        />
      )}
    </div>
  );
}

export { Inbox };
