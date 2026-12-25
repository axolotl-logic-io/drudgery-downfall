"use client";

import { useTranslations } from "next-intl";
import { type JSX, type MouseEvent, useRef } from "react";
import { ActionsMenu, MenuAction } from "@/components/base/actions-menu.tsx";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { ReorderHandle } from "@/components/base/reorder-handle.tsx";
import { ReorderableItem } from "@/components/base/reorderable-item.tsx";
import { SearchHighlight } from "@/components/base/search-highlight.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import { RepeatBadge } from "@/components/features/passages/compact-task-row.tsx";
import type { TaskDialogChoice } from "@/components/features/passages/passage-view.ts";
import { TallyCard } from "@/components/features/tallies/tally-card.tsx";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import type { TaskRuns } from "@/hooks/features/passages/use-task-runs.ts";
import type { TallyOf } from "@/hooks/features/tallies/use-tally-cards.ts";
import { useFocusReturn } from "@/hooks/shared/use-focus-return.ts";
import { itemWords } from "@/util/features/passages/item-words.ts";

interface TaskActionsProps {
  readonly task: Task;
  readonly passage: Passage;
  readonly onSave: TaskRuns["run"];
  readonly busy: boolean;
  readonly onOpen: (dialog: TaskDialogChoice) => void;
}

function TaskActions({
  task,
  passage,
  onSave,
  busy,
  onOpen,
}: TaskActionsProps): JSX.Element {
  const t = useTranslations();
  const { id, text, checkedOff, taskNumber } = task;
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
      : t("passages.taskNumber", { number: taskNumber });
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
      {!checkedOff && (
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

function TaskRow({
  task,
  passage,
  onSave,
  busy,
  onOpen,
  card,
  match,
  layout,
}: TaskActionsProps & {
  readonly card?: TallyOf | undefined;
  readonly match: string;
  readonly layout: "rows" | "cards";
}): JSX.Element {
  const t = useTranslations();
  const { id, text, checkedOff } = task;
  function openChange(event: MouseEvent<HTMLButtonElement>): void {
    onOpen({ kind: "edit", task, opener: event.currentTarget });
  }
  function toggle(): void {
    reportAsyncEventFailure(
      onSave({ kind: "check", id, checkedOff: !checkedOff }),
    );
  }
  const hasCheckbox = passage.type === "task";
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
          label={t("passages.toggle", { text, checkedOff: String(checkedOff) })}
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
        aria-label={t("taskEdit.edit", {
          label: t(`${itemWords(passage.type)}.editTask`),
          text,
        })}
        onClick={openChange}
        aria-haspopup="dialog"
        disabled={busy}
      >
        <SearchHighlight text={text} query={match} />
      </Button>
      <span className="flex items-center">
        <RepeatBadge task={task} />
        <ReorderHandle id={id} text={text} disabled={busy} />
        <TaskActions
          task={task}
          passage={passage}
          onSave={onSave}
          busy={busy}
          onOpen={onOpen}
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
