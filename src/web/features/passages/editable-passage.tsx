"use client";
import { useTranslations } from "next-intl";
import { type JSX, useId, useState } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { FolioSection } from "@/web/base/folio-section.tsx";
import { SearchHighlight } from "@/web/base/search-highlight.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import { itemWords, passageName } from "@/web/features/passages/item-words.ts";
import { shownTasks } from "@/web/features/passages/passage-filters.ts";
import type { PassageProps, TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import { TaskDialogs } from "@/web/features/passages/task-dialogs.tsx";
import { TaskGroup } from "@/web/features/passages/task-group.tsx";
import { TaskRow } from "@/web/features/passages/task-row.tsx";
import { usePassageChanges } from "@/web/features/passages/use-passage-changes.ts";
import { useTaskRuns } from "@/web/features/passages/use-task-runs.ts";
import { useTallyCards } from "@/web/features/tallies/use-tally-cards.ts";

/** The items of a collection, which people can change in place. */
function EditablePassage(props: PassageProps): JSX.Element {
  const { goalId, passage, contents, moveGoals, tallies, view } = props;
  const { type } = passage;
  const t = useTranslations();
  const name = passageName(t, passage);
  const query = props.view === "matches" ? props.query : "";
  const headingId = useId();
  const fallback = props.view === "section" ? props.addRef : undefined;
  const [dialog, setDialog] = useState<TaskDialogChoice | undefined>();
  const changes = usePassageChanges(goalId);
  const { runOn, busy } = changes;
  const tallyCardOf = useTallyCards(goalId, tallies, busy);
  const { tasks, run, place } = useTaskRuns({
    passage,
    contents,
    runOn,
    isCard: view === "section",
    fallback,
  });
  const layout: "rows" | "cards" = type === "tally" ? "cards" : "rows";
  function row(task: Task): JSX.Element {
    const { id, label } = task;
    return (
      <TaskRow
        key={id}
        task={task}
        passage={passage}
        href={goalPath(goalId, id)}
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
  if (props.view === "section") {
    const shown = shownTasks(passage, tasks);
    body = (
      <FolioSection aria-labelledby={headingId} hidden={shown.length === 0}>
        <SectionHead
          id={headingId}
          title={name}
          detail={t(`${itemWords(type)}.passageSize`, { count: shown.length })}
        />
        <TaskGroup tasks={shown} row={row} label={name} layout={layout} onMove={place} />
      </FolioSection>
    );
  } else {
    const matchingIds = new Set(props.matches);
    body = (
      <TaskGroup
        tasks={contents.filter(({ id }) => matchingIds.has(id))}
        row={row}
        label={name}
        layout={layout}
      />
    );
  }
  return (
    <>
      {body}
      {dialog !== undefined && (
        <TaskDialogs
          dialog={dialog}
          passage={passage}
          goalHref={view === "section" ? undefined : goalPath(goalId)}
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

export { EditablePassage };
