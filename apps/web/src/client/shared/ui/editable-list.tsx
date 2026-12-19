"use client";

import { type JSX, type ReactNode, useCallback, useRef, useState } from "react";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { ActionsMenu, MenuAction } from "@/client/shared/ui/actions-menu.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import {
  ReorderableItem,
  ReorderHandle,
} from "@/client/shared/ui/placement.tsx";
import { SplitDialog } from "@/client/shared/ui/split-dialog.tsx";
import { EDITABLE_LIST_COPY } from "@/shared/presentation/copy/editable-list.ts";
import type {
  EditorOptions,
  SplitOptions,
} from "@/shared/presentation/ui/editable-list-contract.ts";
import { mergeClasses } from "@/shared/presentation/ui/merge-classes.ts";
import { SearchHighlight } from "@/shared/presentation/ui/search-highlight.tsx";
import { TaskCheck } from "@/shared/presentation/ui/task-check.tsx";

function EditableListRow({
  id,
  text,
  edit: { editor, label: editLabel, show: onEdit, split },
  actions: { label: actionsLabel, heading: menuLabel, move, children },
  check,
  disabled,
  badge,
  detail,
  date,
  match = "",
  layout = "rows",
}: {
  readonly id: string;
  readonly text: string;
  readonly edit: {
    readonly editor: EditorOptions;
    readonly label: string;
    readonly show: (opener: HTMLElement) => void;
    readonly split?: SplitOptions | undefined;
  };
  readonly actions: {
    readonly label: string;
    readonly heading?: string | undefined;
    readonly move?: {
      readonly label: string;
      readonly show: (opener: HTMLElement | null) => void;
    };
    readonly children: ReactNode;
  };
  readonly check?:
    | {
        readonly checked: boolean;
        readonly label: string;
        readonly toggle: () => Promise<void>;
      }
    | undefined;
  readonly disabled: boolean;
  readonly badge?: ReactNode;
  readonly date?:
    | {
        readonly leaf: ReactNode;
        readonly past: boolean;
        readonly today: boolean;
        readonly fresh: boolean;
      }
    | undefined;
  readonly detail?: ReactNode;
  readonly match?: string;
  readonly layout?: "rows" | "cards";
}): JSX.Element {
  const [splitting, setSplitting] = useState(false);
  const [splitDraft, setSplitDraft] = useState(0);
  const editRef = useRef<HTMLButtonElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const focusTakenRef = useRef(false);
  const startSplitting = useCallback((): void => {
    setSplitDraft((draft) => draft + 1);
    setSplitting(true);
  }, []);
  // The dialog takes focus from the closing menu, and gives it back to the
  // menu's button.
  const keepFocusForSplit = useCallback((): boolean => {
    const restore = !(splitting === true || focusTakenRef.current === true);
    focusTakenRef.current = false;
    return restore;
  }, [splitting]);
  const returnFocus = useCallback((): boolean => {
    moreRef.current?.focus();
    return false;
  }, []);
  const editFromMenu = useCallback((): void => {
    focusTakenRef.current = true;
    if (moreRef.current !== null) {
      onEdit(moreRef.current);
    }
  }, [onEdit]);
  const moveFromMenu = useCallback((): void => {
    focusTakenRef.current = true;
    move?.show(moreRef.current);
  }, [move]);
  const editText = useCallback((): void => {
    if (editRef.current !== null) {
      onEdit(editRef.current);
    }
  }, [onEdit]);
  const toggleItem = useCallback((): void => {
    reportAsyncEventFailure(check?.toggle());
  }, [check]);
  const withControl = check !== undefined || date !== undefined;
  const card = layout === "cards";
  let columns = "grid-cols-row-actions max-item-actions:grid-cols-1";
  if (withControl) {
    columns = "grid-cols-control-row max-item-actions:grid-cols-row-leading";
  }
  const rowStyle = mergeClasses(
    "relative grid min-w-0 items-start rounded-control hover:bg-field/60 focus-within:bg-field/60",
    columns,
    date !== undefined && "gap-x-1 py-0.5",
    date?.today === true && "bg-accent/14",
    date?.fresh === true && "inset-ring-2 inset-ring-accent",
    card &&
      "border border-line/60 bg-surface px-3 pb-3 hover:bg-surface focus-within:bg-surface",
  );
  return (
    <ReorderableItem
      id={id}
      className={rowStyle}
      data-layout={layout}
      data-completed={check?.checked === true}
    >
      {check !== undefined && (
        <TaskCheck
          checked={check.checked}
          disabled={disabled}
          label={check.label}
          onChange={toggleItem}
        />
      )}
      {date !== undefined && (
        <span className="row-span-2 min-w-0 self-center">{date.leaf}</span>
      )}
      <Button
        ref={editRef}
        variant="item"
        data-completed={check?.checked}
        className={mergeClasses(
          "min-w-0 whitespace-pre-wrap",
          withControl && "max-item-actions:font-semibold",
          date?.past === true && "text-muted",
          card && "font-semibold",
        )}
        aria-label={EDITABLE_LIST_COPY.edit(editLabel, text)}
        onClick={editText}
        aria-haspopup="dialog"
        disabled={disabled}
      >
        <SearchHighlight text={text} query={match} />
      </Button>
      <span className="flex items-center max-item-actions:col-start-1 max-item-actions:-col-end-1 max-item-actions:justify-end">
        {badge}
        <ReorderHandle id={id} text={text} disabled={disabled} />
        <ActionsMenu
          label={actionsLabel}
          heading={menuLabel}
          disabled={disabled}
          triggerRef={moreRef}
          onCloseAutoFocus={keepFocusForSplit}
        >
          <MenuAction icon="pencil" onSelect={editFromMenu}>
            {editLabel}
          </MenuAction>
          {split !== undefined && (
            <MenuAction icon="split" onSelect={startSplitting}>
              {split.copy.title}
            </MenuAction>
          )}
          {move !== undefined && (
            <MenuAction icon="move-item" onSelect={moveFromMenu}>
              {move.label}
            </MenuAction>
          )}
          {children}
        </ActionsMenu>
        {split !== undefined && splitDraft > 0 && (
          <SplitDialog
            key={splitDraft}
            open={splitting}
            onOpenChange={setSplitting}
            onCloseAutoFocus={returnFocus}
            text={text}
            editor={editor}
            split={split}
          />
        )}
      </span>
      {detail !== undefined && (
        <span
          className={mergeClasses(
            "col-start-1 -col-end-1 min-w-0 max-item-actions:-col-end-1",
            !card && "-mt-1.5 pb-2.5",
            date !== undefined && "col-start-2 col-end-3",
          )}
        >
          {detail}
        </span>
      )}
    </ReorderableItem>
  );
}

export { EditableListRow };
