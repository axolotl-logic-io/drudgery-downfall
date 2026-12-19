"use client";

import {
  type ComponentProps,
  type JSX,
  type MouseEvent,
  useCallback,
} from "react";
import type { DatedRow } from "@/client/features/passages/dated.ts";
import type { ItemMove } from "@/client/features/passages/item-move-state.ts";
import {
  editorFor,
  type TallyOf,
} from "@/client/features/passages/passage-changes.ts";
import {
  TallyCard,
  TallyPreview,
} from "@/client/features/tallies/tally-card.tsx";
import { reportAsyncEventFailure } from "@/client/shared/async-event.ts";
import { LocalTime } from "@/client/shared/local-time.tsx";
import { MenuAction } from "@/client/shared/ui/actions-menu.tsx";
import { Button } from "@/client/shared/ui/button.tsx";
import { EditableListRow } from "@/client/shared/ui/editable-list.tsx";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Spell } from "@/shared/contracts/passages/spell.ts";
import {
  SPLIT_PARTS,
  type SpellChange,
} from "@/shared/domain/passages/spell.ts";
import { ACTIVITIES_COPY } from "@/shared/presentation/copy/activities.ts";
import { CADENCE_COPY } from "@/shared/presentation/copy/cadence.ts";
import { DATES_COPY } from "@/shared/presentation/copy/dates.ts";
import { LIBRARY_COPY } from "@/shared/presentation/copy/library.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { hoursLabel } from "@/shared/presentation/dates/clock-times.ts";
import { DateLeaf } from "@/shared/presentation/dates/date-leaf.tsx";
import type { SplitOptions } from "@/shared/presentation/ui/editable-list-contract.ts";
import { Icon } from "@/shared/presentation/ui/icon.tsx";
import { SearchHighlight } from "@/shared/presentation/ui/search-highlight.tsx";
import { TaskCheck } from "@/shared/presentation/ui/task-check.tsx";

type RunChange = (change: SpellChange) => Promise<boolean>;

function SpellRow({
  item,
  list,
  showMove,
  run,
  busy,
  card,
  match,
  compact,
  showNumber,
  dated,
  layout,
  onEdit,
}: {
  readonly item: Spell;
  readonly list: Passage;
  readonly run: RunChange;
  readonly busy: boolean;
  readonly card?: TallyOf | undefined;
  // Text being searched for, marked in the item's text.
  readonly match: string;
  readonly compact: boolean;
  readonly showNumber: boolean;
  // A date's leaf and when it is.
  readonly dated?: DatedRow | undefined;
  readonly layout: "rows" | "cards";
  readonly showMove: ItemMove["show"];
  readonly onEdit: (item: Spell, opener: HTMLElement) => void;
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
  const togglePreview = useCallback((): void => {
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
  let checked: boolean | undefined;
  let toggleLabel: string = PASSAGES_COPY.checkOff;
  let leading: JSX.Element | undefined;
  if (list.type === "task") {
    checked = checkedOff;
  }
  if (checkedOff) {
    ({ uncheck: toggleLabel } = PASSAGES_COPY);
  }
  const added = list.type === "quick-note" && (
    <span className="block text-muted text-xs">
      <LocalTime dateTime={item.createdAt} detail="day" />
    </span>
  );
  if (dated !== undefined) {
    const { words } = dated;
    leading = (
      <span
        data-date-mark=""
        data-today={words.today}
        data-past={words.past}
        data-fresh={dated.fresh}
      >
        <Button
          variant="icon"
          label={DATES_COPY.changeDay(item.text, words)}
          title={DATES_COPY.dialog.changeTitle}
          disabled={busy}
          onClick={openChange}
        >
          <DateLeaf words={words} compact={compact} />
        </Button>
      </span>
    );
  }
  let Tally = TallyCard;
  let dateClass = "block text-muted text-xs";
  let when = dated?.words.when;
  if (compact) {
    Tally = TallyPreview;
    dateClass = "text-end text-muted text-xs";
    when = dated?.words.countdown;
  }
  // An activity's header color, hours and weekdays.
  let planned: JSX.Element | undefined;
  if (item.activity !== undefined) {
    const { color, startMinute, endMinute, days } = item.activity;
    planned = (
      <span
        className="flex items-center gap-1.5 text-muted text-xs"
        data-activity-palette={color}
      >
        <span
          className="size-2.5 shrink-0 rounded-full bg-(--activity-fill)"
          aria-hidden="true"
        />
        {ACTIVITIES_COPY.when(
          hoursLabel(startMinute, endMinute),
          ACTIVITIES_COPY.dayList(days),
        )}
      </span>
    );
  }
  const detail = (
    <>
      {added}
      {planned}
      {when !== undefined && <span className={dateClass}>{when}</span>}
      {card !== undefined && <Tally {...card} />}
    </>
  );
  let menuLabel: string | undefined;
  let number: JSX.Element | undefined;
  if (item.taskNumber !== null) {
    menuLabel = PASSAGES_COPY.taskNumber(item.taskNumber);
    if (showNumber) {
      number = (
        <span className="text-muted text-xs">
          {LIBRARY_COPY.taskNumber(item.taskNumber)}
        </span>
      );
    }
  }
  if (compact) {
    return (
      <li className="flex min-w-0 items-center gap-1.5 border-line/35 not-last:border-b">
        {checked !== undefined && (
          <TaskCheck
            compact={true}
            checked={checked}
            disabled={busy}
            label={`${toggleLabel} ${item.text}`}
            onChange={togglePreview}
          />
        )}
        {leading}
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
  // A checked-off task can't be split, and an activity can't be split or
  // moved.
  const isActivity = list.type === "schedule";
  let split: SplitOptions | undefined;
  if (!(checkedOff || isActivity)) {
    split = {
      copy: PASSAGES_COPY.split(list.type),
      maxParts: SPLIT_PARTS.max,
      onSplit: (texts: readonly string[]): Promise<boolean> =>
        run({ kind: "split", id, texts: [...texts] }),
    };
  }
  let check: ComponentProps<typeof EditableListRow>["check"];
  if (list.type === "task") {
    check = { checked: checkedOff, label: toggleLabel, toggle };
  }
  let date: ComponentProps<typeof EditableListRow>["date"];
  if (dated !== undefined) {
    date = {
      leaf: leading,
      past: dated.words.past,
      today: dated.words.today,
      fresh: dated.fresh,
    };
  }
  return (
    <EditableListRow
      id={id}
      text={item.text}
      edit={{
        editor: editorFor(list.type),
        label: PASSAGES_COPY.editSpell(list.type),
        show: editItem,
        split,
      }}
      actions={{
        label: PASSAGES_COPY.actions(list.type),
        heading: menuLabel,
        ...(!isActivity && {
          move: {
            show: (opener: HTMLElement | null): void => {
              showMove(item, opener);
            },
            label: PASSAGES_COPY.move(list.type).menu,
          },
        }),
        children: (
          <MenuAction icon="trash" tone="danger" onSelect={removeItem}>
            {PASSAGES_COPY.removeSpell(list.type)}
          </MenuAction>
        ),
      }}
      check={check}
      disabled={busy}
      detail={detail}
      badge={badge}
      date={date}
      match={match}
      layout={layout}
    />
  );
}

export { SpellRow };
