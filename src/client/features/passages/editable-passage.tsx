"use client";
import { type JSX, type RefObject, useRef, useState } from "react";
import { FolioDivider } from "@/client/base/folio-divider.tsx";
import { HeldRoom } from "@/client/base/held-room.tsx";
import { PageWorkspace } from "@/client/base/page-workspace.tsx";
import { TaskMoveDialog } from "@/client/features/passages/move-task-dialog.tsx";
import { PassageAdd } from "@/client/features/passages/passage-add.tsx";
import { PassageCardTasks } from "@/client/features/passages/passage-card-tasks.tsx";
import {
  shownCount,
  shownTasks,
} from "@/client/features/passages/passage-filters.ts";
import type {
  PassageDialog,
  PassageProps,
} from "@/client/features/passages/passage-view.ts";
import { returnFocus } from "@/client/features/passages/return-focus.ts";
import { SplitDialog } from "@/client/features/passages/split-dialog.tsx";
import { TaskDialog } from "@/client/features/passages/task-dialog.tsx";
import type { Refuse } from "@/client/features/passages/task-draft.ts";
import {
  PassageTaskGroups,
  TaskGroup,
} from "@/client/features/passages/task-groups.tsx";
import { TaskRow } from "@/client/features/passages/task-row.tsx";
import { usePassageChanges } from "@/client/features/passages/use-passage-changes.ts";
import { useTaskRuns } from "@/client/features/passages/use-task-runs.ts";
import { useTallyCards } from "@/client/features/tallies/use-tally-cards.ts";
import type { Task } from "@/domain/features/passages/task.ts";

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
  const closing = {
    finalFocus: (): false => {
      returnFocus(dialog?.opener, fallback);
      return false;
    },
    onClosed: (): void => {
      setDialog(undefined);
    },
  };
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
        count={shownCount(passage, shown)}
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
      {(dialog?.kind === "add" || dialog?.kind === "edit") && (
        <TaskDialog
          {...closing}
          task={dialog.task}
          passage={passage}
          contents={contents}
          onSave={runOn}
        />
      )}
      {dialog?.kind === "split" && (
        <SplitDialog
          {...closing}
          kind={type}
          text={dialog.task.text}
          onSplit={(
            texts: readonly string[],
            refuse: Refuse,
          ): Promise<boolean> =>
            run(
              { kind: "split", id: dialog.task.id, texts: [...texts] },
              refuse,
            )
          }
        />
      )}
      {dialog?.kind === "move" && (
        <TaskMoveDialog
          {...closing}
          task={dialog.task}
          passage={passage}
          grimoires={moveGrimoires}
          grimoireId={grimoireId}
          changes={changes}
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
