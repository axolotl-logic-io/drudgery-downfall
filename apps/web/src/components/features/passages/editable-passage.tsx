"use client";
import {
  type ComponentProps,
  type JSX,
  type ReactNode,
  type RefObject,
  useCallback,
  useRef,
  useState,
} from "react";
import { FolioDivider } from "@/components/base/folio-divider.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { NoticeSlot } from "@/components/base/notice-slot.tsx";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import { ItemMoveDialog } from "@/components/features/passages/move-item-dialog.tsx";
import { PassageCardTasks } from "@/components/features/passages/passage-card-tasks.tsx";
import {
  shownCount,
  shownItems,
} from "@/components/features/passages/passage-filters.ts";
import { PassageHeader } from "@/components/features/passages/passage-heading.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import type { PassageProps } from "@/components/features/passages/passage-view.ts";
import { TaskDialog } from "@/components/features/passages/task-dialog.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { useItemMove } from "@/hooks/features/passages/use-item-move.ts";
import { usePassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";
import { useTaskRuns } from "@/hooks/features/passages/use-task-runs.ts";
import { useTallyCards } from "@/hooks/features/tallies/use-tally-cards.ts";
import type { ReorderZone } from "@/hooks/shared/use-reorder-group.ts";

import { PassageAdd, PassageTaskGroups } from "./passage-add.tsx";
import { TaskRow } from "./task-row.tsx";

// Overview and the Passage page share the task groups and their dialogs.
function PassageTasks(props: PassageProps): JSX.Element {
  const { questId, list, contents, moveGrimoires, tallies, view } = props;
  const { type } = list;
  const isOnGrimoires = view === "grimoires";
  const shouldShowNumber = !(isOnGrimoires && props.heading === true);
  const isCard = view === "pinned" || isOnGrimoires;
  const sectionRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const [itemDialog, setItemDialog] =
    useState<ComponentProps<typeof TaskDialog>["choice"]>();
  const changes = usePassageChanges(questId);
  const { runOn, busy } = changes;
  const tallyCardOf = useTallyCards(questId, tallies, busy);
  let fallback: RefObject<HTMLElement | null> = fieldRef;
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
  const { items, run, place, transfer } = useTaskRuns({
    list,
    contents,
    runOn,
    isCard,
    sectionRef,
    addRef,
  });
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
          list={list}
          contents={contents}
          fieldRef={fieldRef}
          runOn={runOn}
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
