"use client";
import { useTranslations } from "next-intl";
import { type JSX, type RefObject, useId, useRef, useState } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { FolioDivider } from "@/web/base/folio-divider.tsx";
import { FolioSection } from "@/web/base/folio-section.tsx";
import { HeldRoom } from "@/web/base/held-room.tsx";
import { PageWorkspace } from "@/web/base/page-workspace.tsx";
import { SearchHighlight } from "@/web/base/search-highlight.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import { itemWords, passageName } from "@/web/features/passages/item-words.ts";
import { PassageAdd } from "@/web/features/passages/passage-add.tsx";
import { PassageCardTasks } from "@/web/features/passages/passage-card-tasks.tsx";
import { isDone, shownTasks } from "@/web/features/passages/passage-filters.ts";
import type { PassageDialog, PassageProps } from "@/web/features/passages/passage-view.ts";
import { TaskDialogs } from "@/web/features/passages/task-dialogs.tsx";
import { PassageTaskGroups, TaskGroup } from "@/web/features/passages/task-groups.tsx";
import { TaskRow } from "@/web/features/passages/task-row.tsx";
import { usePassageChanges } from "@/web/features/passages/use-passage-changes.ts";
import { useTaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { useTallyCards } from "@/web/features/tallies/use-tally-cards.ts";

function PassageTasks(props: PassageProps): JSX.Element {
  const { goalId, passage, contents, moveGoals, tallies, view } = props;
  const { type } = passage;
  const t = useTranslations();
  const name = passageName(t, passage);
  const query = props.view === "matches" ? props.query : "";
  const isCard = view === "pinned" || view === "section";
  const headingId = useId();
  const sectionRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLInputElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  const [dialog, setDialog] = useState<PassageDialog | undefined>();
  const changes = usePassageChanges(goalId);
  const { runOn, busy } = changes;
  const tallyCardOf = useTallyCards(goalId, tallies, busy);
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
    // On the page, a heading already names the label of each open item.
    const label = view === "page" && !isDone(task) ? null : task.label;
    return (
      <TaskRow
        key={task.id}
        task={task}
        passage={passage}
        href={goalPath(goalId, task.id)}
        onSave={run}
        busy={busy}
        layout={layout}
        card={tallyCardOf(task)}
        match={query}
        detail={label === null ? undefined : <SearchHighlight text={label.name} query={query} />}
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
            label={name}
            layout={layout}
            onMove={place}
            zone={{ key: passage.id, area: sectionRef, transfer }}
          />
        </HeldRoom>
      </PassageCardTasks>
    );
  } else if (props.view === "section") {
    const shown = shownTasks(passage, tasks);
    body = (
      <FolioSection
        ref={sectionRef}
        tabIndex={-1}
        aria-labelledby={headingId}
        hidden={shown.length === 0}
      >
        <SectionHead
          id={headingId}
          title={name}
          detail={t(`${itemWords(type)}.passageSize`, { count: shown.length })}
        />
        <TaskGroup tasks={shown} row={row} label={name} layout={layout} onMove={place} />
      </FolioSection>
    );
  } else if (props.view === "matches") {
    const matchingIds = new Set(props.matches);
    body = (
      <TaskGroup
        tasks={contents.filter(({ id }) => matchingIds.has(id))}
        row={row}
        label={name}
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
          contents={tasks}
          row={row}
          layout={layout}
          onMove={place}
          onAdd={(label: string, opener: HTMLElement): void => {
            setDialog({ kind: "add", label, opener });
          }}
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
            view === "page" || view === "section" ? undefined : goalPath(goalId, passage.id)
          }
          hasLabelField={view !== "section"}
          contents={contents}
          goalId={goalId}
          moveGoals={moveGoals}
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
