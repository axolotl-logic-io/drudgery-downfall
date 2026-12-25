"use client";

import { type JSX, type MouseEvent, useCallback, useRef } from "react";
import { ActionsMenu, MenuAction } from "@/components/base/actions-menu.tsx";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import { SearchHighlight } from "@/components/base/search-highlight.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import {
  CompactTaskRow,
  RepeatBadge,
} from "@/components/features/passages/compact-task-row.tsx";
import { TallyCard } from "@/components/features/tallies/tally-card.tsx";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { TASK_EDIT_COPY } from "@/copy/features/passages/task-edit.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { TaskMove } from "@/hooks/features/passages/use-task-move.ts";
import type { TaskRuns } from "@/hooks/features/passages/use-task-runs.ts";
import type { TallyOf } from "@/hooks/features/tallies/use-tally-cards.ts";
import { useFocusReturn } from "@/hooks/shared/use-focus-return.ts";

interface TaskActionsProps {
  readonly task: Task;
  readonly passage: Passage;
  readonly onSave: TaskRuns["run"];
  readonly busy: boolean;
  readonly onOpenMove: TaskMove["show"];
  readonly onEdit: (task: Task, opener: HTMLElement) => void;
  readonly onSplit: (task: Task, opener: HTMLElement) => void;
}

// A task's menu.
function TaskActions({
  task,
  passage,
  onSave,
  busy,
  onOpenMove,
  onEdit,
  onSplit,
}: TaskActionsProps): JSX.Element {
  const { id, text, checkedOff, taskNumber } = task;
  const words = PASSAGES_COPY.wordsOf(passage.type);
  const moreRef = useRef<HTMLButtonElement>(null);
  const focusTakenRef = useRef(false);
  const returnFocusTo = useFocusReturn(!busy);
  // A dialog takes focus from the closing menu.
  const keepFocusForDialog = useCallback((): boolean => {
    const shouldRestoreFocus = !focusTakenRef.current;
    focusTakenRef.current = false;
    return shouldRestoreFocus;
  }, []);
  function editFromMenu(): void {
    focusTakenRef.current = true;
    if (moreRef.current !== null) {
      onEdit(task, moreRef.current);
    }
  }
  function splitFromMenu(): void {
    focusTakenRef.current = true;
    if (moreRef.current !== null) {
      onSplit(task, moreRef.current);
    }
  }
  function moveFromMenu(): void {
    focusTakenRef.current = true;
    onOpenMove(task, moreRef.current);
  }
  // A refused removal leaves the task, and its button takes focus back.
  function removeTask(): void {
    returnFocusTo(moreRef);
    reportAsyncEventFailure(onSave({ kind: "remove", id }));
  }
  const heading: string | undefined =
    taskNumber === null ? undefined : PASSAGES_COPY.taskNumber(taskNumber);
  return (
    <ActionsMenu
      label={PASSAGES_COPY.actions(text)}
      heading={heading}
      disabled={busy}
      triggerRef={moreRef}
      finalFocus={keepFocusForDialog}
    >
      <MenuAction icon="pencil" onSelect={editFromMenu}>
        {words.editTask}
      </MenuAction>
      {!checkedOff && (
        <MenuAction icon="split" onSelect={splitFromMenu}>
          {words.split.title}
        </MenuAction>
      )}
      <MenuAction icon="move-task" onSelect={moveFromMenu}>
        {words.move.menu}
      </MenuAction>
      <MenuAction icon="trash" tone="danger" onSelect={removeTask}>
        {words.removeTask}
      </MenuAction>
    </ActionsMenu>
  );
}

// A task of a passage: a short line on a card on Grimoires, and elsewhere a
// row or card with a drag handle and a menu.
function TaskRow({
  task,
  passage,
  onOpenMove,
  onSave,
  busy,
  card,
  match,
  compact,
  showNumber,
  layout,
  onEdit,
  onSplit,
}: TaskActionsProps & {
  readonly card?: TallyOf | undefined;
  // Text being searched for, marked in the task's text.
  readonly match: string;
  readonly compact: boolean;
  readonly showNumber: boolean;
  readonly layout: "rows" | "cards";
}): JSX.Element {
  const { id, text, checkedOff } = task;
  function openChange(event: MouseEvent<HTMLButtonElement>): void {
    onEdit(task, event.currentTarget);
  }
  function toggle(): void {
    reportAsyncEventFailure(
      onSave({ kind: "check", id, checkedOff: !checkedOff }),
    );
  }
  const toggleLabel = PASSAGES_COPY.toggle(text, checkedOff);
  const hasCheckbox = passage.type === "task";
  const words = <SearchHighlight text={text} query={match} />;
  if (compact) {
    return (
      <CompactTaskRow
        task={task}
        words={words}
        toggleLabel={toggleLabel}
        hasCheckbox={hasCheckbox}
        showNumber={showNumber}
        busy={busy}
        card={card}
        onToggle={toggle}
        onEdit={openChange}
      />
    );
  }
  const isCard = layout === "cards";
  return (
    <ReorderableItem
      id={id}
      className={mergeClasses(
        "relative grid min-w-0 grid-cols-control-row items-start rounded-control hover:bg-field/60 focus-within:bg-field/60",
        isCard &&
          "border border-line-soft bg-surface px-3 pb-3 hover:bg-surface focus-within:bg-surface",
      )}
      data-completed={hasCheckbox && checkedOff}
    >
      {hasCheckbox && (
        <TaskCheck
          checked={checkedOff}
          busy={busy}
          label={toggleLabel}
          onChange={toggle}
        />
      )}
      <Button
        variant="item"
        data-completed={hasCheckbox && checkedOff}
        className={mergeClasses(
          "min-w-0 whitespace-pre-wrap",
          !hasCheckbox && "col-span-2",
          isCard && "font-semibold",
        )}
        aria-label={TASK_EDIT_COPY.edit(
          PASSAGES_COPY.wordsOf(passage.type).editTask,
          text,
        )}
        onClick={openChange}
        aria-haspopup="dialog"
        disabled={busy}
      >
        {words}
      </Button>
      <span className="flex items-center">
        <RepeatBadge task={task} />
        <ReorderHandle id={id} text={text} disabled={busy} />
        <TaskActions
          task={task}
          passage={passage}
          onSave={onSave}
          busy={busy}
          onOpenMove={onOpenMove}
          onEdit={onEdit}
          onSplit={onSplit}
        />
      </span>
      {card !== undefined && (
        <span
          className={mergeClasses(
            "col-start-1 -col-end-1 min-w-0",
            !isCard && "-mt-1.5 pb-2.5",
          )}
        >
          <TallyCard {...card} />
        </span>
      )}
    </ReorderableItem>
  );
}

export { TaskRow };
