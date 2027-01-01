"use client";
import { useTranslations } from "next-intl";
import { type JSX, useId, useState } from "react";
import type { Task } from "@/domain/features/passages/task.ts";
import { goalPath } from "@/shared/features/goals/goal-path.ts";
import { FolioSection } from "@/web/base/folio-section.tsx";
import { SectionHead } from "@/web/base/section-head.tsx";
import { itemWords, passageName } from "@/web/features/passages/item-words.ts";
import { shownTasks } from "@/web/features/passages/passage-filters.ts";
import type { PassageProps, TaskDialogChoice } from "@/web/features/passages/passage-view.ts";
import { TaskDialogs } from "@/web/features/passages/task-dialogs.tsx";
import { TaskGroup } from "@/web/features/passages/task-group.tsx";
import { TaskRow } from "@/web/features/passages/task-row.tsx";
import { usePassageChanges } from "@/web/features/passages/use-passage-changes.ts";
import { useTaskRuns } from "@/web/features/passages/use-task-runs.ts";

/** The items of a collection, which people can change in place. */
function EditablePassage({
  goalId,
  passage,
  contents,
  moveGoals,
  addRef,
}: PassageProps): JSX.Element {
  const { type } = passage;
  const t = useTranslations();
  const name = passageName(t, passage);
  const headingId = useId();
  const [dialog, setDialog] = useState<TaskDialogChoice | undefined>();
  const changes = usePassageChanges(goalId);
  const { runOn, busy } = changes;
  const { tasks, run, place } = useTaskRuns({
    passage,
    contents,
    runOn,
    fallback: addRef,
  });
  function row(task: Task): JSX.Element {
    return (
      <TaskRow
        key={task.id}
        task={task}
        passage={passage}
        href={goalPath(goalId, task.id)}
        onSave={run}
        busy={busy}
        onOpen={setDialog}
      />
    );
  }
  const shown = shownTasks(tasks);
  return (
    <>
      <FolioSection aria-labelledby={headingId} hidden={shown.length === 0}>
        <SectionHead
          id={headingId}
          title={name}
          detail={t(`${itemWords(type)}.passageSize`, { count: shown.length })}
        />
        <TaskGroup tasks={shown} row={row} label={name} onMove={place} />
      </FolioSection>
      {dialog !== undefined && (
        <TaskDialogs
          dialog={dialog}
          passage={passage}
          contents={contents}
          goalId={goalId}
          moveGoals={moveGoals}
          changes={changes}
          onSave={run}
          fallback={addRef}
          onClosed={(): void => {
            setDialog(undefined);
          }}
        />
      )}
    </>
  );
}

export { EditablePassage };
