"use client";

import {
  type JSX,
  type MouseEvent,
  useCallback,
  useRef,
  useState,
} from "react";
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
import { SplitDialog } from "@/components/features/passages/split-dialog.tsx";
import { TallyCard } from "@/components/features/tallies/tally-card.tsx";
import { EDITABLE_LIST_COPY } from "@/copy/features/passages/editable-list.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskChange } from "@/domain/features/passages/task.ts";
import type { ItemMove } from "@/hooks/features/passages/use-item-move.ts";
import type { TallyOf } from "@/hooks/features/tallies/use-tally-cards.ts";

interface TaskActionsProps {
  readonly item: Task;
  readonly run: (change: TaskChange) => Promise<boolean>;
  readonly busy: boolean;
  readonly showMove: ItemMove["show"];
  readonly onEdit: (item: Task, opener: HTMLElement) => void;
}

// A task's menu, and the Split dialog that it opens.
function TaskActions({
  item,
  run,
  busy,
  showMove,
  onEdit,
}: TaskActionsProps): JSX.Element {
  const { id, text, checkedOff, taskNumber } = item;
  const [splitting, setSplitting] = useState(false);
  const [splitDraft, setSplitDraft] = useState(0);
  const moreRef = useRef<HTMLButtonElement>(null);
  const focusTakenRef = useRef(false);
  const startSplitting = useCallback((): void => {
    setSplitDraft((draft) => draft + 1);
    setSplitting(true);
  }, []);
  // The dialog takes focus from the closing menu, and gives it back to the
  // menu's button.
  const keepFocusForSplit = useCallback((): boolean => {
    const shouldRestoreFocus = !(
      splitting === true || focusTakenRef.current === true
    );
    focusTakenRef.current = false;
    return shouldRestoreFocus;
  }, [splitting]);
  const returnFocus = useCallback((): boolean => {
    moreRef.current?.focus();
    return false;
  }, []);
  const editFromMenu = useCallback((): void => {
    focusTakenRef.current = true;
    if (moreRef.current !== null) {
      onEdit(item, moreRef.current);
    }
  }, [item, onEdit]);
  const moveFromMenu = useCallback((): void => {
    focusTakenRef.current = true;
    showMove(item, moreRef.current);
  }, [item, showMove]);
  const removeItem = useCallback((): void => {
    reportAsyncEventFailure(run({ kind: "remove", id }));
  }, [id, run]);
  const split = useCallback(
    (texts: readonly string[]): Promise<boolean> =>
      run({ kind: "split", id, texts: [...texts] }),
    [id, run],
  );
  let heading: string | undefined;
  if (taskNumber !== null) {
    heading = PASSAGES_COPY.taskNumber(taskNumber);
  }
  return (
    <>
      <ActionsMenu
        label={PASSAGES_COPY.actions}
        heading={heading}
        disabled={busy}
        triggerRef={moreRef}
        onCloseAutoFocus={keepFocusForSplit}
      >
        <MenuAction icon="pencil" onSelect={editFromMenu}>
          {PASSAGES_COPY.editTask}
        </MenuAction>
        {!checkedOff && (
          <MenuAction icon="split" onSelect={startSplitting}>
            {PASSAGES_COPY.split.title}
          </MenuAction>
        )}
        <MenuAction icon="move-item" onSelect={moveFromMenu}>
          {PASSAGES_COPY.move.menu}
        </MenuAction>
        <MenuAction icon="trash" tone="danger" onSelect={removeItem}>
          {PASSAGES_COPY.removeTask}
        </MenuAction>
      </ActionsMenu>
      {!checkedOff && splitDraft > 0 && (
        <SplitDialog
          key={splitDraft}
          open={splitting}
          onOpenChange={setSplitting}
          onCloseAutoFocus={returnFocus}
          text={text}
          onSplit={split}
        />
      )}
    </>
  );
}

// A task of a passage: a short line on a card on Grimoires, and elsewhere a
// row or card with a drag handle and a menu.
function TaskRow({
  item,
  list,
  showMove,
  run,
  busy,
  card,
  match,
  compact,
  showNumber,
  layout,
  onEdit,
}: TaskActionsProps & {
  readonly list: Passage;
  readonly card?: TallyOf | undefined;
  // Text being searched for, marked in the item's text.
  readonly match: string;
  readonly compact: boolean;
  readonly showNumber: boolean;
  readonly layout: "rows" | "cards";
}): JSX.Element {
  const { id, text, checkedOff } = item;
  const openChange = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      onEdit(item, event.currentTarget);
    },
    [item, onEdit],
  );
  const toggle = useCallback((): void => {
    reportAsyncEventFailure(
      run({ kind: "check", id, checkedOff: !checkedOff }),
    );
  }, [id, run, checkedOff]);
  let toggleLabel: string = PASSAGES_COPY.checkOff;
  if (checkedOff) {
    ({ uncheck: toggleLabel } = PASSAGES_COPY);
  }
  const hasCheckbox = list.type === "task";
  const words = <SearchHighlight text={text} query={match} />;
  if (compact) {
    return (
      <CompactTaskRow
        item={item}
        words={words}
        toggleLabel={toggleLabel}
        hasCheckbox={hasCheckbox}
        showNumber={showNumber}
        busy={busy}
        card={card}
        toggle={toggle}
        openChange={openChange}
      />
    );
  }
  const isCard = layout === "cards";
  let columns = "grid-cols-row-actions max-item-actions:grid-cols-1";
  if (hasCheckbox) {
    columns = "grid-cols-control-row max-item-actions:grid-cols-row-leading";
  }
  return (
    <ReorderableItem
      id={id}
      className={mergeClasses(
        "relative grid min-w-0 items-start rounded-control hover:bg-field/60 focus-within:bg-field/60",
        columns,
        isCard &&
          "border border-line/60 bg-surface px-3 pb-3 hover:bg-surface focus-within:bg-surface",
      )}
      data-layout={layout}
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
          hasCheckbox && "max-item-actions:font-semibold",
          isCard && "font-semibold",
        )}
        aria-label={EDITABLE_LIST_COPY.edit(PASSAGES_COPY.editTask, text)}
        onClick={openChange}
        aria-haspopup="dialog"
        disabled={busy}
      >
        {words}
      </Button>
      <span className="flex items-center max-item-actions:col-start-1 max-item-actions:-col-end-1 max-item-actions:justify-end">
        <RepeatBadge item={item} />
        <ReorderHandle id={id} text={text} disabled={busy} />
        <TaskActions
          item={item}
          run={run}
          busy={busy}
          showMove={showMove}
          onEdit={onEdit}
        />
      </span>
      {card !== undefined && (
        <span
          className={mergeClasses(
            "col-start-1 -col-end-1 min-w-0 max-item-actions:-col-end-1",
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
