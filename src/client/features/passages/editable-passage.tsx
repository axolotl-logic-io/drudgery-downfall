"use client";
import { type JSX, type RefObject, useRef, useState } from "react";
import { FolioDivider } from "@/client/base/folio-divider.tsx";
import { HeldRoom } from "@/client/base/held-room.tsx";
import { PageWorkspace } from "@/client/base/page-workspace.tsx";
import { PassageAdd } from "@/client/features/passages/passage-add.tsx";
import { PassageCardTasks } from "@/client/features/passages/passage-card-tasks.tsx";
import { shownTasks } from "@/client/features/passages/passage-filters.ts";
import type {
  PassageDialog,
  PassageProps,
} from "@/client/features/passages/passage-view.ts";
import { TaskDialogs } from "@/client/features/passages/task-dialogs.tsx";
import {
  PassageTaskGroups,
  TaskGroup,
} from "@/client/features/passages/task-groups.tsx";
import { TaskRow } from "@/client/features/passages/task-row.tsx";
import { usePassageChanges } from "@/client/features/passages/use-passage-changes.ts";
import { useTaskRuns } from "@/client/features/passages/use-task-runs.ts";
import { useTallyCards } from "@/client/features/tallies/use-tally-cards.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { grimoirePath } from "@/shared/features/grimoires/grimoire-path.ts";

function PassageTasks(props: PassageProps): JSX.Element {
  const { grimoireId, passage, contents, moveGrimoires, tallies, view } = props;
  const { type } = passage;
  const isCard = view === "pinned";
  const sectionRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<PassageDialog | undefined>();
  const changes = usePassageChanges(grimoireId);
  const { runOn, busy } = changes;
  const tallyCardOf = useTallyCards(grimoireId, tallies, busy);
  const fallback: RefObject<HTMLElement | null> = isCard ? addRef : fieldRef;
  const { tasks, run, place, transfer } = useTaskRuns({
    passage,
    contents,
    runOn,
    isCard,
    sectionRef,
    fallback,
  });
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
        match={props.view === "matches" ? props.query : ""}
        onOpen={setDialog}
      />
    );
  }
  let body: JSX.Element;
  if (props.view === "pinned") {
    const shown = shownTasks(passage, tasks);
    body = (
      <PassageCardTasks
        passage={passage}
        href={props.href}
        onPin={props.onPin}
        count={shown.length}
        sectionRef={sectionRef}
        addRef={addRef}
        onAdd={(): void => {
          setDialog({ kind: "add" });
        }}
      >
        <HeldRoom>
          <TaskGroup
            tasks={shown}
            row={row}
            label={passage.name}
            layout={layout}
            onMove={place}
            zone={{ key: passage.id, area: sectionRef, transfer }}
          />
        </HeldRoom>
      </PassageCardTasks>
    );
  } else if (props.view === "matches") {
    const matchingIds = new Set(props.matches);
    body = (
      <TaskGroup
        tasks={contents.filter(({ id }) => matchingIds.has(id))}
        row={row}
        label={passage.name}
        layout={layout}
      />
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
          passage={passage}
          contents={contents}
          row={row}
          layout={layout}
          onMove={place}
        />
      </>
    );
  }
  return (
    <>
      {body}
      {dialog !== undefined && (
        <TaskDialogs
          dialog={dialog}
          passage={passage}
          passageHref={
            view === "page" ? undefined : grimoirePath(grimoireId, passage.id)
          }
          contents={contents}
          grimoireId={grimoireId}
          moveGrimoires={moveGrimoires}
          changes={changes}
          onSave={run}
          fallback={fallback}
          onClosed={(): void => {
            setDialog(undefined);
          }}
        />
      )}
    </>
  );
}

function EditablePassage(props: PassageProps): JSX.Element {
  if (props.view !== "page") {
    return <PassageTasks {...props} />;
  }
  return (
    <PageWorkspace inset="padded">
      <PassageTasks {...props} />
    </PageWorkspace>
  );
}

export { EditablePassage };
