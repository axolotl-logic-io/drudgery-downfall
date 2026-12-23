"use client";

import {
  type ComponentProps,
  type JSX,
  type MouseEvent,
  useCallback,
} from "react";
import { MenuAction } from "@/components/base/actions-menu.tsx";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { Icon } from "@/components/base/icon.tsx";
import { SearchHighlight } from "@/components/base/search-highlight.tsx";
import { TaskCheck } from "@/components/base/task-check.tsx";
import { EditableListRow } from "@/components/features/passages/editable-list.tsx";
import type { SplitOptions } from "@/components/features/passages/editable-list-contract.ts";
import { TASK_EDITOR } from "@/components/features/passages/task-editor.ts";
import {
  CompactTally,
  TallyCard,
} from "@/components/features/tallies/tally-card.tsx";
import { SPLIT_PARTS } from "@/constants/features/passages/passages.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { CADENCE_COPY } from "@/copy/features/streaks/cadence.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskChange } from "@/domain/features/passages/task.ts";
import type { ItemMove } from "@/hooks/features/passages/use-item-move.ts";
import type { TallyOf } from "@/hooks/features/tallies/use-tally-cards.ts";

type RunChange = (change: TaskChange) => Promise<boolean>;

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
}: {
  readonly item: Task;
  readonly list: Passage;
  readonly run: RunChange;
  readonly busy: boolean;
  readonly card?: TallyOf | undefined;
  // Text being searched for, marked in the item's text.
  readonly match: string;
  readonly compact: boolean;
  readonly showNumber: boolean;
  readonly layout: "rows" | "cards";
  readonly showMove: ItemMove["show"];
  readonly onEdit: (item: Task, opener: HTMLElement) => void;
}): JSX.Element {
  const { id, checkedOff } = item;
  const editItem = useCallback(
    (opener: HTMLElement): void => {
      onEdit(item, opener);
    },
    [item, onEdit],
  );
  const openChange = useCallback(
    (event: MouseEvent<HTMLButtonElement>): void => {
      editItem(event.currentTarget);
    },
    [editItem],
  );
  const toggle = useCallback(async (): Promise<void> => {
    await run({ kind: "check", id, checkedOff: !checkedOff });
  }, [id, run, checkedOff]);
  const toggleCompact = useCallback((): void => {
    reportAsyncEventFailure(toggle());
  }, [toggle]);
  const removeItem = useCallback((): void => {
    reportAsyncEventFailure(run({ kind: "remove", id }));
  }, [id, run]);
  let badge: JSX.Element | undefined;
  if (item.recurring) {
    badge = (
      <span role="img" aria-label={CADENCE_COPY.repeats(item.cadence)}>
        <Icon name="repeat" />
      </span>
    );
  }
  let toggleLabel: string = PASSAGES_COPY.checkOff;
  if (checkedOff) {
    ({ uncheck: toggleLabel } = PASSAGES_COPY);
  }
  let detail: JSX.Element | undefined;
  if (card !== undefined) {
    let Tally = TallyCard;
    if (compact) {
      Tally = CompactTally;
    }
    detail = <Tally {...card} />;
  }
  let menuLabel: string | undefined;
  let number: JSX.Element | undefined;
  if (item.taskNumber !== null) {
    menuLabel = PASSAGES_COPY.taskNumber(item.taskNumber);
    if (showNumber) {
      number = (
        <span className="text-xs text-muted">
          {GRIMOIRES_PAGE_COPY.taskNumber(item.taskNumber)}
        </span>
      );
    }
  }
  if (compact) {
    return (
      <li className="flex min-w-0 items-center gap-1.5 border-line/35 not-last:border-b">
        {list.type === "task" && (
          <TaskCheck
            compact={true}
            checked={checkedOff}
            busy={busy}
            label={`${toggleLabel} ${item.text}`}
            onChange={toggleCompact}
          />
        )}
        {number}
        <Button
          variant="item"
          className="min-w-0 flex-1"
          data-completed={checkedOff || undefined}
          onClick={openChange}
          disabled={busy}
          aria-haspopup="dialog"
        >
          <span className="wrap-anywhere">
            <SearchHighlight text={item.text} query={match} />
          </span>
        </Button>
        {badge}
        {detail}
      </li>
    );
  }
  // A checked-off task can't be split.
  let split: SplitOptions | undefined;
  if (!checkedOff) {
    split = {
      copy: PASSAGES_COPY.split,
      maxParts: SPLIT_PARTS.max,
      onSplit: (texts: readonly string[]): Promise<boolean> =>
        run({ kind: "split", id, texts: [...texts] }),
    };
  }
  let check: ComponentProps<typeof EditableListRow>["check"];
  if (list.type === "task") {
    check = { checked: checkedOff, label: toggleLabel, toggle };
  }
  return (
    <EditableListRow
      id={id}
      text={item.text}
      edit={{
        editor: TASK_EDITOR,
        label: PASSAGES_COPY.editTask,
        show: editItem,
        split,
      }}
      actions={{
        label: PASSAGES_COPY.actions,
        heading: menuLabel,
        move: {
          show: (opener: HTMLElement | null): void => {
            showMove(item, opener);
          },
          label: PASSAGES_COPY.move.menu,
        },
        children: (
          <MenuAction icon="trash" tone="danger" onSelect={removeItem}>
            {PASSAGES_COPY.removeTask}
          </MenuAction>
        ),
      }}
      check={check}
      disabled={busy}
      detail={detail}
      badge={badge}
      match={match}
      layout={layout}
    />
  );
}

export { TaskRow };
