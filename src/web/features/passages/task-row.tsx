"use client";

import type { Route } from "next";
import { useTranslations } from "next-intl";
import { type JSX, type ReactNode, useRef } from "react";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { ActionsMenu, MenuAction } from "@/web/base/actions-menu.tsx";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { mergeClasses } from "@/web/base/merge-classes.ts";
import { ReorderHandle } from "@/web/base/reorder-handle.tsx";
import { ReorderableItem } from "@/web/base/reorderable-item.tsx";
import { itemWords } from "@/web/features/passages/item-words.ts";
import { isDone } from "@/web/features/passages/passage-filters.ts";
import type { TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import {
  HabitCounter,
  HabitIcon,
  TaskTitle,
  TaskToggle,
} from "@/web/features/passages/task-row-parts.tsx";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { ScheduleBadge } from "@/web/features/schedules/schedule-badge.tsx";
import { useFocusReturn } from "@/web/shared/use-focus-return.ts";

/** Extends the title's click area and its hover tint over the line below. */
const TITLE_OVER_DETAIL =
  "isolate min-h-0 pt-2 pb-0 after:absolute after:inset-x-0 after:top-0 after:-bottom-6 after:-z-1 after:rounded-action usable:hover:bg-transparent usable:hover:after:bg-primary/10";

interface TaskActionsProps {
  readonly task: Task;
  readonly passage: Passage;
  readonly onSave: TaskRuns["run"];
  readonly busy: boolean;
  readonly onOpen: (dialog: TaskDialogChoice) => void;
}

function TaskActions({ task, passage, onSave, busy, onOpen }: TaskActionsProps): JSX.Element {
  const t = useTranslations();
  const { id, text, taskNumber } = task;
  const words = itemWords(passage.type);
  const moreRef = useRef<HTMLButtonElement>(null);
  const focusTakenRef = useRef(false);
  const returnFocusTo = useFocusReturn(!busy);
  function shouldReturnFocus(): boolean {
    const shouldRestoreFocus = !focusTakenRef.current;
    focusTakenRef.current = false;
    return shouldRestoreFocus;
  }
  function openFromMenu(kind: TaskDialogChoice["kind"]): void {
    focusTakenRef.current = true;
    if (moreRef.current !== null) {
      onOpen({ kind, task, opener: moreRef.current });
    }
  }
  function removeTask(): void {
    returnFocusTo(moreRef);
    reportAsyncEventFailure(onSave({ kind: "remove", id }));
  }
  const heading: string | undefined =
    taskNumber === null ? undefined : t("passages.taskNumber", { number: taskNumber });
  return (
    <ActionsMenu
      label={t("passages.actions", { text })}
      heading={heading}
      disabled={busy}
      triggerRef={moreRef}
      finalFocus={shouldReturnFocus}
    >
      <MenuAction
        icon="pencil"
        onSelect={(): void => {
          openFromMenu("edit");
        }}
      >
        {t(`${words}.editTask`)}
      </MenuAction>
      {!isDone(task) && (
        <MenuAction
          icon="split"
          onSelect={(): void => {
            openFromMenu("split");
          }}
        >
          {t(`${words}.split.title`)}
        </MenuAction>
      )}
      <MenuAction
        icon="move-task"
        onSelect={(): void => {
          openFromMenu("move");
        }}
      >
        {t(`${words}.move.menu`)}
      </MenuAction>
      <MenuAction icon="trash" tone="danger" onSelect={removeTask}>
        {t(`${words}.removeTask`)}
      </MenuAction>
    </ActionsMenu>
  );
}

function TaskDetail({
  task,
  children,
}: {
  readonly task: Task;
  readonly children: ReactNode;
}): JSX.Element {
  return (
    <span className="pointer-events-none relative col-start-2 flex min-w-0 flex-wrap items-center gap-x-3 border-transparent border-x-(length:--action-line-width) px-2 pb-1 text-xs wrap-anywhere text-muted">
      {children}
      <ScheduleBadge task={task} inline={true} />
    </span>
  );
}

function TaskRow({
  task,
  passage,
  href,
  onSave,
  busy,
  onOpen,
  match,
  detail,
  action,
}: TaskActionsProps & {
  /** The item's own page. */
  readonly href: Route;
  readonly match: string;
  readonly detail?: ReactNode;
  readonly action?: ReactNode;
}): JSX.Element {
  const { id, text, recurring } = task;
  const hasDetail = detail !== undefined || recurring;
  return (
    <ReorderableItem
      id={id}
      className={mergeClasses(
        "relative grid min-w-0 grid-cols-control-row items-start",
        hasDetail && "items-center",
        recurring && "sm:grid-cols-counter-row",
      )}
      data-completed={isDone(task)}
    >
      <span className={mergeClasses(hasDetail && "row-span-2")}>
        {recurring ? <HabitIcon /> : <TaskToggle task={task} busy={busy} onSave={onSave} />}
      </span>
      <TaskTitle
        task={task}
        href={href}
        match={match}
        className={mergeClasses(hasDetail && TITLE_OVER_DETAIL)}
      />
      {recurring && (
        <HabitCounter
          habit={task}
          onSave={onSave}
          className="max-sm:col-start-2 max-sm:row-start-3 max-sm:mx-2 max-sm:mb-2 sm:row-span-2"
        />
      )}
      <span
        className={mergeClasses(
          "flex items-center",
          hasDetail && "row-span-2",
          recurring && "max-sm:col-start-3 max-sm:row-start-1 max-sm:self-start",
        )}
      >
        {!hasDetail && <ScheduleBadge task={task} />}
        <ReorderHandle id={id} text={text} disabled={busy} />
        {action}
        <TaskActions task={task} passage={passage} onSave={onSave} busy={busy} onOpen={onOpen} />
      </span>
      {hasDetail && <TaskDetail task={task}>{detail}</TaskDetail>}
    </ReorderableItem>
  );
}

export { TaskActions, TaskRow };
