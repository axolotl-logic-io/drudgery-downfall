"use client";
import {
  type ComponentProps,
  type JSX,
  type ReactNode,
  type RefObject,
  useRef,
  useState,
} from "react";
import { FolioDivider } from "@/components/base/folio-divider.tsx";
import { mergeClasses } from "@/components/base/merge-classes.ts";
import { NoticeSlot } from "@/components/base/notice-slot.tsx";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import { TaskMoveDialog } from "@/components/features/passages/move-task-dialog.tsx";
import {
  PassageAdd,
  PassageTaskGroups,
} from "@/components/features/passages/passage-add.tsx";
import { PassageCardTasks } from "@/components/features/passages/passage-card-tasks.tsx";
import {
  shownCount,
  shownTasks,
} from "@/components/features/passages/passage-filters.ts";
import { PassageHeader } from "@/components/features/passages/passage-heading.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import type { PassageProps } from "@/components/features/passages/passage-view.ts";
import { TaskDialog } from "@/components/features/passages/task-dialog.tsx";
import { TaskRow } from "@/components/features/passages/task-row.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { usePassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";
import { useTaskMove } from "@/hooks/features/passages/use-task-move.ts";
import { useTaskRuns } from "@/hooks/features/passages/use-task-runs.ts";
import { useTallyCards } from "@/hooks/features/tallies/use-tally-cards.ts";
import type { ReorderZone } from "@/hooks/shared/use-reorder-group.ts";

// Overview and the Passage page share the task groups and their dialogs.
function PassageTasks(props: PassageProps): JSX.Element {
  const { grimoireId, passage, contents, moveGrimoires, tallies, view } = props;
  const { type } = passage;
  const isOnGrimoires = view === "grimoires";
  const shouldShowNumber = !(isOnGrimoires && props.heading === true);
  const isCard = view === "pinned" || isOnGrimoires;
  const sectionRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const [taskDialog, setTaskDialog] =
    useState<ComponentProps<typeof TaskDialog>["choice"]>();
  const changes = usePassageChanges(grimoireId);
  const { runOn, busy } = changes;
  const tallyCardOf = useTallyCards(grimoireId, tallies, busy);
  const fallback: RefObject<HTMLElement | null> = isCard ? addRef : fieldRef;
  const { show: showMove, dialog: moveDialog } = useTaskMove({
    grimoireId,
    passage,
    grimoires: moveGrimoires,
    changes,
    fallback,
  });
  const { tasks, run, place, transfer } = useTaskRuns({
    passage,
    contents,
    runOn,
    isCard,
    sectionRef,
    fallback,
  });
  function startAdding(): void {
    setTaskDialog({ kind: "add" });
  }
  function editTask(task: Task, opener: HTMLElement): void {
    setTaskDialog({ kind: "edit", task, opener });
  }
  function closeTaskDialog(): void {
    setTaskDialog(undefined);
  }
  const match = props.view === "matches" ? props.query : "";
  const layout: "rows" | "cards" = type === "tally" ? "cards" : "rows";
  function row(task: Task): JSX.Element {
    return (
      <TaskRow
        key={task.id}
        task={task}
        passage={passage}
        onSave={run}
        busy={busy}
        layout={layout}
        card={tallyCardOf(task)}
        match={match}
        compact={isOnGrimoires}
        showNumber={shouldShowNumber}
        onOpenMove={showMove}
        onEdit={editTask}
      />
    );
  }
  function group(
    rows: readonly Task[],
    label: string,
    order: "reorderable" | "fixed" = "fixed",
  ): JSX.Element | null {
    let onMove: typeof place | undefined;
    let zone: ReorderZone | undefined;
    if (order === "reorderable") {
      onMove = place;
      // A pinned passage's tasks move to and from the other pinned
      // passages, even while it has none.
      if (view === "pinned") {
        zone = { key: passage.id, area: sectionRef, transfer };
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
          layout === "rows" && "divide-y divide-line-row",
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
  }
  let body: JSX.Element | null;
  if (props.view === "pinned" || props.view === "grimoires") {
    const shown = shownTasks(passage, tasks);
    let taskRows: ReactNode;
    if (props.view === "pinned") {
      taskRows = (
        <NoticeSlot>{group(shown, passage.name, "reorderable")}</NoticeSlot>
      );
    } else {
      taskRows = shown.map(row);
    }
    body = (
      <PassageCardTasks
        card={props}
        count={shownCount(passage, shown)}
        sectionRef={sectionRef}
        addRef={addRef}
        onAdd={startAdding}
      >
        {taskRows}
      </PassageCardTasks>
    );
  } else if (props.view === "matches") {
    const matchingIds = new Set(props.matches);
    body = group(
      contents.filter(({ id }) => matchingIds.has(id)),
      passage.name,
    );
  } else {
    body = (
      <>
        <PassageAdd
          passage={passage}
          contents={contents}
          fieldRef={fieldRef}
          onSave={runOn}
          busy={busy}
        />
        <FolioDivider />
        <PassageTaskGroups
          type={type}
          contents={contents}
          name={passage.name}
          group={group}
        />
      </>
    );
  }
  return (
    <>
      {body}
      {taskDialog !== undefined && (
        <TaskDialog
          choice={taskDialog}
          passage={passage}
          contents={contents}
          onSave={runOn}
          fallback={fallback}
          onClose={closeTaskDialog}
        />
      )}
      <TaskMoveDialog {...moveDialog} />
    </>
  );
}

function EditablePassage(props: PassageProps): JSX.Element {
  const { passage, contents, moveGrimoires, grimoireId } = props;
  if (props.view !== "page") {
    return <PassageTasks {...props} />;
  }
  const count =
    passage.type === "task"
      ? contents.filter(({ checkedOff }) => !checkedOff).length
      : contents.length;
  return (
    <PageWorkspace inset="padded">
      <PassageHeader
        count={GRIMOIRE_OVERVIEW_COPY.passageSize(passage.type, count)}
        actions={
          <PassageSettings
            grimoireId={grimoireId}
            passage={passage}
            grimoires={moveGrimoires}
            count={contents.length}
          />
        }
      />
      <PassageTasks {...props} />
    </PageWorkspace>
  );
}

export { EditablePassage };
