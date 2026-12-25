"use client";
import { type JSX, type RefObject, useRef, useState } from "react";
import { FolioDivider } from "@/components/base/folio-divider.tsx";
import { HeldRoom } from "@/components/base/held-room.tsx";
import { PageWorkspace } from "@/components/base/page-workspace.tsx";
import { TaskMoveDialog } from "@/components/features/passages/move-task-dialog.tsx";
import { PassageAdd } from "@/components/features/passages/passage-add.tsx";
import { PassageCardTasks } from "@/components/features/passages/passage-card-tasks.tsx";
import {
  shownCount,
  shownTasks,
} from "@/components/features/passages/passage-filters.ts";
import { PassageHeader } from "@/components/features/passages/passage-heading.tsx";
import { PassageSettings } from "@/components/features/passages/passage-settings.tsx";
import type {
  PassageDialog,
  PassageProps,
} from "@/components/features/passages/passage-view.ts";
import { returnFocus } from "@/components/features/passages/return-focus.ts";
import { SplitDialog } from "@/components/features/passages/split-dialog.tsx";
import { TaskDialog } from "@/components/features/passages/task-dialog.tsx";
import type { Refuse } from "@/components/features/passages/task-draft.ts";
import {
  PassageTaskGroups,
  TaskGroup,
} from "@/components/features/passages/task-groups.tsx";
import { TaskRow } from "@/components/features/passages/task-row.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import type { Task } from "@/domain/features/passages/task.ts";
import { usePassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";
import { useTaskRuns } from "@/hooks/features/passages/use-task-runs.ts";
import { useTallyCards } from "@/hooks/features/tallies/use-tally-cards.ts";

// Overview and the Passage page share the task groups and their dialogs.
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
  const { passage, contents, moveGrimoires, grimoireId } = props;
  if (props.view !== "page") {
    return <PassageTasks {...props} />;
  }
  return (
    <PageWorkspace inset="padded">
      <PassageHeader
        count={GRIMOIRE_OVERVIEW_COPY.passageSize(
          passage.type,
          shownCount(passage, contents),
        )}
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
