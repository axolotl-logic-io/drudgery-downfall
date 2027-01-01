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
import { TaskTitle, TaskToggle } from "@/web/features/passages/task-row-parts.tsx";
import type { TaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { ScheduleBadge } from "@/web/features/schedules/schedule-badge.tsx";
import { TallyCard } from "@/web/features/tallies/tally-card.tsx";
import type { TallyOf } from "@/web/features/tallies/use-tally-cards.ts";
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
    taskNumber === null
      ? undefined
      : t("passages.taskNumber", { kind: passage.type, number: taskNumber });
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

function BelowTask({
  card,
  isCard,
  below,
}: {
  readonly card: TallyOf | undefined;
  readonly isCard: boolean;
  readonly below: ReactNode;
}): JSX.Element {
  return (
    <>
      {card !== undefined && (
        <span
          className={mergeClasses("col-start-1 -col-end-1 min-w-0", !isCard && "-mt-1.5 pb-2.5")}
        >
          <TallyCard {...card} />
        </span>
      )}
      {below !== undefined && <span className="col-start-2 -col-end-1 px-2 pb-3">{below}</span>}
    </>
  );
}

function TaskRow({
  task,
  passage,
  href,
  onSave,
  busy,
  onOpen,
  card,
  match,
  layout,
  detail,
  action,
  lead,
  below,
}: TaskActionsProps & {
  /** The item's own page. */
  readonly href: Route;
  readonly card?: TallyOf | undefined;
  readonly match: string;
  readonly layout: "rows" | "cards";
  readonly detail?: ReactNode;
  readonly action?: ReactNode;
  /** Stands where a checkbox would, for an item without one. */
  readonly lead?: ReactNode;
  readonly below?: ReactNode;
}): JSX.Element {
  const { id, text } = task;
  const hasStart = lead !== undefined || passage.type !== "tally";
  const isCard = layout === "cards";
  const hasDetail = detail !== undefined;
  return (
    <ReorderableItem
      id={id}
      className={mergeClasses(
        "relative grid min-w-0 grid-cols-control-row items-start",
        isCard && "rounded-control border border-line-soft bg-surface px-3 pb-3",
        hasDetail && "items-center",
      )}
      data-completed={isDone(task)}
    >
      {hasStart && (
        <span className={mergeClasses(hasDetail && "row-span-2")}>
          {lead ?? <TaskToggle task={task} busy={busy} onSave={onSave} />}
        </span>
      )}
      <TaskTitle
        task={task}
        href={href}
        match={match}
        className={mergeClasses(
          !hasStart && "col-span-2",
          isCard && "font-semibold",
          hasDetail && TITLE_OVER_DETAIL,
        )}
      />
      <span className={mergeClasses("flex items-center", hasDetail && "row-span-2")}>
        {!hasDetail && <ScheduleBadge task={task} />}
        <ReorderHandle id={id} text={text} disabled={busy} />
        {action}
        <TaskActions task={task} passage={passage} onSave={onSave} busy={busy} onOpen={onOpen} />
      </span>
      {hasDetail && <TaskDetail task={task}>{detail}</TaskDetail>}
      <BelowTask card={card} isCard={isCard} below={below} />
    </ReorderableItem>
  );
}

export { TaskRow };
