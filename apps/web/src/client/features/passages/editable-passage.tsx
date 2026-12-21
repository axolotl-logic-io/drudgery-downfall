"use client";

import type { Route } from "next";
import {
  type ComponentProps,
  type JSX,
  type ReactNode,
  type RefObject,
  useCallback,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { useDateDialogs } from "@/client/features/passages/date-dialog-state.ts";
import { DateDialog } from "@/client/features/passages/date-dialogs.tsx";
import type { DateDraft, DatedRow } from "@/client/features/passages/dated.ts";
import { useItemMove } from "@/client/features/passages/item-move-state.ts";
import { ItemMoveDialog } from "@/client/features/passages/move-item-dialog.tsx";
import {
  editorFor,
  usePassageChanges,
  useTallyCards,
} from "@/client/features/passages/passage-changes.ts";
import { PassageSettings } from "@/client/features/passages/passage-settings.tsx";
import { TaskDialog } from "@/client/features/passages/task-dialog.tsx";
import { keepFocus } from "@/client/shared/keep-focus.ts";
import { Button } from "@/client/shared/ui/button.tsx";
import { NoticeSlot } from "@/client/shared/ui/notice-slot.tsx";
import { PinnedPassageCard } from "@/client/shared/ui/pinned-card.tsx";
import { ReorderableList } from "@/client/shared/ui/placement.tsx";
import {
  type ReorderZone,
  useCrossingInto,
} from "@/client/shared/ui/use-reorder-group.ts";
import { useEntry } from "@/client/shared/use-entry.ts";
import type { MoveGrimoire } from "@/shared/contracts/passages/move-choices.ts";
import type { Passage } from "@/shared/contracts/passages/passage.ts";
import type { Task } from "@/shared/contracts/passages/task.ts";
import type { GrimoireId } from "@/shared/domain/ids.ts";
import { isPast } from "@/shared/domain/passages/dates.ts";
import { sameText } from "@/shared/domain/passages/passage.ts";
import {
  shownCount,
  shownItems,
} from "@/shared/domain/passages/passage-filters.ts";
import {
  TASK_CHANGE,
  type TaskChange,
  type TaskId,
} from "@/shared/domain/passages/task.ts";
import type { Cadence, LocalDate } from "@/shared/domain/streaks/streaks.ts";
import type { TallyGrimoire } from "@/shared/domain/tallies/tally.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/shared/presentation/copy/grimoire-overview.ts";
import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
import { PASSAGE_PAGE_COPY } from "@/shared/presentation/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/shared/presentation/copy/passages.ts";
import { dayWords } from "@/shared/presentation/dates/date-words.ts";
import { PassageHeader } from "@/shared/presentation/passages/passage-heading.tsx";
import type { PinChanger } from "@/shared/presentation/passages/passage-summary.ts";
import { FolioDivider } from "@/shared/presentation/ui/folio-divider.tsx";
import { mergeClasses } from "@/shared/presentation/ui/merge-classes.ts";
import { PageWorkspace } from "@/shared/presentation/ui/page-workspace.tsx";

import { PassageAdd, PassageTaskGroups } from "./passage-add.tsx";
import { TaskRow } from "./task-row.tsx";

interface PassageData {
  readonly questId: GrimoireId;
  readonly list: Passage;
  readonly contents: readonly Task[];
  readonly moveGrimoires: readonly MoveGrimoire[];
  readonly tallies?: TallyGrimoire | undefined;
  readonly today?: LocalDate | undefined;
}

type PassageView =
  | { readonly view: "page" }
  | {
      readonly view: "grimoires";
      // The section's name, which tells it from another quest's list of the
      // same name on the Grimoires page.
      readonly label: string;
      readonly heading?: boolean;
      readonly className?: string;
      readonly footer?: ReactNode;
    }
  | {
      readonly view: "matches";
      readonly query: string;
      readonly matches: readonly TaskId[];
    }
  | {
      readonly view: "pinned";
      readonly href: Route;
      readonly onPin: PinChanger;
    };

type PassageProps = PassageData & PassageView;

function withCheck(
  items: readonly Task[],
  { id, checkedOff }: { readonly id: TaskId; readonly checkedOff: boolean },
): readonly Task[] {
  return items.map((item) => {
    if (item.id === id) {
      return { ...item, checkedOff };
    }
    return item;
  });
}

// The Overview card and Grimoires card show the same tasks with different
// headings and add controls.
function PassageCardTasks({
  card,
  count,
  sectionRef,
  addRef,
  onAdd,
  children,
}: {
  readonly card: PassageData &
    Extract<PassageView, { view: "pinned" | "grimoires" }>;
  readonly count: number;
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly addRef: RefObject<HTMLButtonElement | null>;
  readonly onAdd: () => void;
  readonly children: ReactNode;
}): JSX.Element {
  const { list } = card;
  const crossing = useCrossingInto(list.id);
  const size = GRIMOIRE_OVERVIEW_COPY.passageSize(list.type, count);
  let addLabel = GRIMOIRES_PAGE_COPY.addTo(list.name);
  let accessibleLabel: string | undefined;
  if (card.view === "pinned") {
    addLabel = PASSAGES_COPY.addTask;
    accessibleLabel = GRIMOIRE_OVERVIEW_COPY.addTo(list.name);
  }
  const add = (
    <Button
      ref={addRef}
      variant="link"
      icon="plus"
      size="sm"
      aria-label={accessibleLabel}
      aria-haspopup="dialog"
      onClick={onAdd}
    >
      {addLabel}
    </Button>
  );
  if (card.view === "pinned") {
    return (
      <PinnedPassageCard
        list={list}
        href={card.href}
        size={size}
        onPin={card.onPin}
        dropTarget={crossing}
        ref={sectionRef}
      >
        {children}
        <div className="-mx-1.5 flex flex-wrap items-center gap-x-1 border-line/50 border-t text-sm first:border-t-0">
          {add}
        </div>
      </PinnedPassageCard>
    );
  }
  return (
    <>
      <section
        ref={sectionRef}
        tabIndex={-1}
        aria-label={card.label}
        className={`min-w-0 px-3 pt-1 pb-2 ${card.className ?? ""}`}
      >
        {card.heading === true && (
          <h4 className="grimoire-card-passage-heading font-heading font-semibold text-sm">
            {list.name}
            {list.type === "task" && (
              <>
                {GRIMOIRES_PAGE_COPY.separator}
                {size}
              </>
            )}
          </h4>
        )}
        <ul className="min-w-0" aria-label={list.name}>
          {children}
        </ul>
      </section>
      {card.footer !== undefined && (
        <div className="order-last col-span-full flex flex-wrap items-center justify-between gap-x-2 border-line/35 border-t px-3 text-muted text-xs">
          {add}
          {card.footer}
        </div>
      )}
    </>
  );
}

// Overview and the Passage page share the task groups and their dialogs.
function PassageTasks(props: PassageProps): JSX.Element {
  const { questId, list, contents, moveGrimoires, tallies, today, view } =
    props;
  const { type } = list;
  const isDate = type === "date";
  const onGrimoires = view === "grimoires";
  const showNumber = !(onGrimoires && props.heading === true);
  const pinned = view === "pinned" || onGrimoires;
  const sectionRef = useRef<HTMLElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const [pastOpen, setPastOpen] = useState(false);
  const [cadence, setCadence] = useState<Cadence>();
  const [itemDialog, setItemDialog] =
    useState<ComponentProps<typeof TaskDialog>["choice"]>();
  const [items, showCheck] = useOptimistic(contents, withCheck);
  const changes = usePassageChanges(questId);
  const { runOn, busy } = changes;
  const tallyCardOf = useTallyCards(questId, tallies, busy);
  let addCadence: Cadence | undefined;
  if (type === "task") {
    addCadence = cadence;
  }
  // Refuses a text the passage already has, and says why.
  const validate = useCallback(
    (value: string): ReturnType<ReturnType<typeof editorFor>["validate"]> => {
      const checked = editorFor(type).validate(value);
      if ("text" in checked) {
        const same = contents.find((item) => sameText(item, checked.text));
        if (same !== undefined) {
          return {
            problem: GRIMOIRE_OVERVIEW_COPY.adder.already(
              same.text,
              same.checkedOff,
            ),
          };
        }
      }
      return checked;
    },
    [contents, type],
  );
  function add(draft: string): Promise<boolean> {
    return runOn(
      list,
      {
        kind: "add",
        text: draft,
        ...(addCadence !== undefined && { cadence: addCadence }),
      },
      {
        status: PASSAGE_PAGE_COPY.added(draft, list.name),
      },
    );
  }
  const entry = useEntry(validate, add);
  const { inputRef, clear } = entry;
  const savedDate = useCallback(
    ({ day }: DateDraft): void => {
      if (view === "page" && isDate && today !== undefined) {
        clear();
        if (isPast(day, today)) {
          setPastOpen(true);
        }
      }
    },
    [clear, isDate, today, view],
  );
  const {
    add: addDate,
    change: changeDate,
    move: moveDate,
    fresh,
    dialog: dateDialog,
  } = useDateDialogs({ list, contents, today, changes, onSaved: savedDate });
  let fallback: RefObject<HTMLElement | null> = inputRef;
  if (pinned) {
    fallback = addRef;
  }
  const { show: showMove, dialog: moveDialog } = useItemMove({
    questId,
    list,
    quests: moveGrimoires,
    changes,
    toDate: moveDate,
    fallback,
  });
  const run = useCallback(
    (change: TaskChange): Promise<boolean> => {
      if (!pinned || change.kind !== "check") {
        return runOn(list, change);
      }
      // A one-off task leaves the pinned passage when checked off, and a
      // recurring task stays, checked, until its next period.
      const leaving = items.find(({ id }) => id === change.id);
      if (leaving?.recurring !== true) {
        keepFocus(sectionRef.current, addRef.current ?? sectionRef.current);
      }
      return runOn(list, change, {
        show: (): void => {
          showCheck(change);
        },
      });
    },
    [items, list, pinned, runOn, showCheck],
  );
  const place = useCallback(
    (id: string, before: string | undefined): Promise<boolean> => {
      const change = TASK_CHANGE.safeParse({
        kind: "place",
        id,
        before,
      }).data;
      if (change === undefined) {
        return Promise.resolve(false);
      }
      return run(change);
    },
    [run],
  );
  let addInDialog:
    | ((text: string, opener: HTMLElement | null) => void)
    | undefined;
  if (isDate) {
    addInDialog = addDate;
  }
  // Moves a task dragged here to another pinned passage, just before the
  // task before there, or to its end.
  const transfer = useCallback(
    (id: string, to: string, before: string | undefined): Promise<boolean> => {
      const change = TASK_CHANGE.safeParse({
        kind: "move",
        id,
        destination: to,
        before,
      }).data;
      if (change === undefined) {
        return Promise.resolve(false);
      }
      return run(change);
    },
    [run],
  );
  const startAdding = useCallback((): void => {
    if (addInDialog === undefined) {
      setItemDialog({ kind: "add" });
    } else {
      addInDialog("", addRef.current);
    }
  }, [addInDialog]);
  const editItem = useCallback((item: Task, opener: HTMLElement): void => {
    setItemDialog({ kind: "edit", item, opener });
  }, []);
  const closeItemDialog = useCallback((): void => {
    setItemDialog(undefined);
  }, []);
  let match = "";
  if (props.view === "matches") {
    match = props.query;
  }
  let layout: "rows" | "cards" = "rows";
  if (type === "tally") {
    layout = "cards";
  }
  const row = useCallback(
    (item: Task): JSX.Element => {
      let dated: DatedRow | undefined;
      let edit = editItem;
      if (isDate && today !== undefined && item.day !== null) {
        dated = {
          words: dayWords(item.day, today),
          fresh: fresh?.day === item.day && fresh.text === item.text,
        };
        edit = changeDate;
      }
      return (
        <TaskRow
          key={item.id}
          item={item}
          list={list}
          run={run}
          busy={busy}
          dated={dated}
          layout={layout}
          card={tallyCardOf(item)}
          match={match}
          compact={onGrimoires}
          showNumber={showNumber}
          showMove={showMove}
          onEdit={edit}
        />
      );
    },
    [
      busy,
      changeDate,
      editItem,
      fresh,
      isDate,
      layout,
      list,
      run,
      match,
      onGrimoires,
      showMove,
      showNumber,
      tallyCardOf,
      today,
    ],
  );
  const group = useCallback(
    (
      rows: readonly Task[],
      label: string,
      reorder = false,
    ): JSX.Element | null => {
      let onMove: typeof place | undefined;
      let zone: ReorderZone | undefined;
      if (reorder && !isDate) {
        onMove = place;
        // A pinned passage's tasks move to and from the other pinned
        // passages, even while it has none.
        if (view === "pinned") {
          zone = { key: list.id, area: sectionRef, transfer };
        }
      }
      if (rows.length === 0 && zone === undefined) {
        return null;
      }
      return (
        <ReorderableList
          label={label}
          className={mergeClasses(
            "flex min-w-0 flex-col font-body text-base",
            layout === "rows" && "divide-y divide-line/40",
            layout === "cards" && "grid grid-cols-editable-cards gap-3",
            view === "pinned" && "py-1",
            rows.length === 0 && "hidden",
          )}
          layout={layout}
          onMove={onMove}
          zone={zone}
        >
          {rows.map(row)}
        </ReorderableList>
      );
    },
    [isDate, layout, list.id, place, row, transfer, view],
  );
  let body: JSX.Element | null;
  if (props.view === "pinned" || props.view === "grimoires") {
    const shown = shownItems(list, items, today);
    let tasks: ReactNode;
    if (props.view === "pinned") {
      tasks = <NoticeSlot>{group(shown, list.name, true)}</NoticeSlot>;
    } else {
      tasks = shown.map(row);
    }
    body = (
      <PassageCardTasks
        card={props}
        count={shownCount(list, shown)}
        sectionRef={sectionRef}
        addRef={addRef}
        onAdd={startAdding}
      >
        {tasks}
      </PassageCardTasks>
    );
  } else if (props.view === "matches") {
    const matchingIds = new Set(props.matches);
    body = group(
      contents.filter(({ id }) => matchingIds.has(id)),
      list.name,
    );
  } else {
    body = (
      <>
        <PassageAdd
          type={type}
          entry={entry}
          addInDialog={addInDialog}
          cadence={addCadence}
          setCadence={setCadence}
          busy={busy}
        />
        <FolioDivider />
        <PassageTaskGroups
          contents={contents}
          name={list.name}
          type={type}
          today={today}
          fresh={fresh}
          pastOpen={pastOpen}
          setPastOpen={setPastOpen}
          group={group}
        />
      </>
    );
  }
  return (
    <>
      {body}
      {itemDialog !== undefined && (
        <TaskDialog
          choice={itemDialog}
          list={list}
          contents={contents}
          run={runOn}
          fallback={fallback}
          onClose={closeItemDialog}
        />
      )}
      <ItemMoveDialog {...moveDialog} />
      <DateDialog {...dateDialog} />
    </>
  );
}

function EditablePassage(props: PassageProps): JSX.Element {
  const { list, contents, moveGrimoires, questId } = props;
  if (props.view !== "page") {
    return <PassageTasks {...props} />;
  }
  let count = contents.length;
  if (list.type === "task") {
    count = contents.filter(({ checkedOff }) => !checkedOff).length;
  }
  return (
    <PageWorkspace inset="quest">
      <PassageHeader
        count={GRIMOIRE_OVERVIEW_COPY.passageSize(list.type, count)}
        actions={
          <PassageSettings
            questId={questId}
            list={list}
            quests={moveGrimoires}
            count={contents.length}
          />
        }
      />
      {(list.type !== "date" || props.today !== undefined) && (
        <PassageTasks key={String(list.type === "date")} {...props} />
      )}
    </PageWorkspace>
  );
}

export { EditablePassage };
