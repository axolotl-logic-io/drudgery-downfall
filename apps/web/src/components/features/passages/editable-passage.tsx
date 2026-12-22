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
import type { EditorOptions } from "@/components/features/passages/editable-list-contract.ts";
import { keepFocus } from "@/components/features/passages/keep-focus.ts";
import { ItemMoveDialog } from "@/components/features/passages/move-item-dialog.tsx";
import { PassageHeader } from "@/components/features/passages/passage-heading.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import type { PinChanger } from "@/components/features/passages/passage-summary.ts";
import { PinnedPassageCard } from "@/components/features/passages/pinned-passage-card.tsx";
import { TaskDialog } from "@/components/features/passages/task-dialog.tsx";
import { TASK_EDITOR } from "@/components/features/passages/task-editor.ts";
import { Button } from "@/components/ui/button.tsx";
import { FolioDivider } from "@/components/ui/folio-divider.tsx";
import { mergeClasses } from "@/components/ui/merge-classes.ts";
import { NoticeSlot } from "@/components/ui/notice-slot.tsx";
import { PageWorkspace } from "@/components/ui/page-workspace.tsx";
import { ReorderableList } from "@/components/ui/placement.tsx";
import { Heading } from "@/components/ui/typography.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/grimoire-overview.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/grimoires-page.ts";
import { PASSAGE_PAGE_COPY } from "@/copy/passage-page.ts";
import { PASSAGES_COPY } from "@/copy/passages.ts";
import type { GrimoireId } from "@/domain/ids.ts";
import type { MoveGrimoire } from "@/domain/passages/move-choices.ts";
import type { Passage } from "@/domain/passages/passage.ts";
import {
  TASK_CHANGE,
  type Task,
  type TaskChange,
  type TaskId,
} from "@/domain/passages/task.ts";
import type { Cadence } from "@/domain/streaks/streaks.ts";
import type { TallyGrimoire } from "@/domain/tallies/tally.ts";
import { type AddOutcome, useEntry } from "@/hooks/use-entry.ts";
import { useItemMove } from "@/hooks/use-item-move.ts";
import { usePassageChanges } from "@/hooks/use-passage-changes.ts";
import {
  type ReorderZone,
  useHasCrossingInto,
} from "@/hooks/use-reorder-group.ts";
import { useTallyCards } from "@/hooks/use-tally-cards.ts";
import {
  shownCount,
  shownItems,
} from "@/shared/rules/passages/passage-filters.ts";
import { hasSameText } from "@/shared/rules/passages/task-text.ts";

import { PassageAdd, PassageTaskGroups } from "./passage-add.tsx";
import { TaskRow } from "./task-row.tsx";

interface PassageData {
  readonly questId: GrimoireId;
  readonly list: Passage;
  readonly contents: readonly Task[];
  readonly moveGrimoires: readonly MoveGrimoire[];
  readonly tallies?: TallyGrimoire | undefined;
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
  const crossing = useHasCrossingInto(list.id);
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
        <div className="-mx-1.5 flex flex-wrap items-center gap-x-1 border-t border-line/50 text-sm first:border-t-0">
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
        className={mergeClasses("min-w-0 px-3 pt-1 pb-2", card.className)}
      >
        {card.heading === true && (
          <Heading
            as="h4"
            className="grimoire-card-passage-heading"
            size="group"
          >
            {list.name}
            {list.type === "task" && (
              <>
                {GRIMOIRES_PAGE_COPY.separator}
                {size}
              </>
            )}
          </Heading>
        )}
        <ul className="min-w-0" aria-label={list.name}>
          {children}
        </ul>
      </section>
      {card.footer !== undefined && (
        <div className="order-last col-span-full flex flex-wrap items-center justify-between gap-x-2 border-t border-line/35 px-3 text-xs text-muted">
          {add}
          {card.footer}
        </div>
      )}
    </>
  );
}

// Overview and the Passage page share the task groups and their dialogs.
function PassageTasks(props: PassageProps): JSX.Element {
  const { questId, list, contents, moveGrimoires, tallies, view } = props;
  const { type } = list;
  const isOnGrimoires = view === "grimoires";
  const shouldShowNumber = !(isOnGrimoires && props.heading === true);
  const isCard = view === "pinned" || isOnGrimoires;
  const sectionRef = useRef<HTMLElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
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
    (value: string): ReturnType<EditorOptions["validate"]> => {
      const checked = TASK_EDITOR.validate(value);
      if ("text" in checked) {
        const same = contents.find((item) => hasSameText(item, checked.text));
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
    [contents],
  );
  async function add(draft: string): Promise<AddOutcome> {
    const isAdded = await runOn(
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
    if (isAdded) {
      return "added";
    }
    return "refused";
  }
  const entry = useEntry(validate, add);
  const { inputRef } = entry;
  let fallback: RefObject<HTMLElement | null> = inputRef;
  if (isCard) {
    fallback = addRef;
  }
  const { show: showMove, dialog: moveDialog } = useItemMove({
    questId,
    list,
    quests: moveGrimoires,
    changes,
    fallback,
  });
  const run = useCallback(
    (change: TaskChange): Promise<boolean> => {
      if (!isCard || change.kind !== "check") {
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
    [items, list, isCard, runOn, showCheck],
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
    setItemDialog({ kind: "add" });
  }, []);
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
    (item: Task): JSX.Element => (
      <TaskRow
        key={item.id}
        item={item}
        list={list}
        run={run}
        busy={busy}
        layout={layout}
        card={tallyCardOf(item)}
        match={match}
        compact={isOnGrimoires}
        showNumber={shouldShowNumber}
        showMove={showMove}
        onEdit={editItem}
      />
    ),
    [
      busy,
      editItem,
      layout,
      list,
      run,
      match,
      isOnGrimoires,
      showMove,
      shouldShowNumber,
      tallyCardOf,
    ],
  );
  const group = useCallback(
    (
      rows: readonly Task[],
      label: string,
      order: "reorderable" | "fixed" = "fixed",
    ): JSX.Element | null => {
      let onMove: typeof place | undefined;
      let zone: ReorderZone | undefined;
      if (order === "reorderable") {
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
    [layout, list.id, place, row, transfer, view],
  );
  let body: JSX.Element | null;
  if (props.view === "pinned" || props.view === "grimoires") {
    const shown = shownItems(list, items);
    let tasks: ReactNode;
    if (props.view === "pinned") {
      tasks = <NoticeSlot>{group(shown, list.name, "reorderable")}</NoticeSlot>;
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
          cadence={addCadence}
          setCadence={setCadence}
          busy={busy}
        />
        <FolioDivider />
        <PassageTaskGroups
          type={type}
          contents={contents}
          name={list.name}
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
      <PassageTasks {...props} />
    </PageWorkspace>
  );
}

export { EditablePassage };
