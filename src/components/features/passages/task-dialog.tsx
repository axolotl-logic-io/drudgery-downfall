"use client";

import type { JSX } from "react";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import {
  type ValidateText,
  validateNewText,
} from "@/components/features/passages/task-editor.ts";
import { TaskFormDialog } from "@/components/features/passages/task-form-dialog.tsx";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { TASK_EDIT_COPY } from "@/copy/features/passages/task-edit.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskChange } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";

const ADD_COPY: typeof GRIMOIRE_OVERVIEW_COPY.adder =
  GRIMOIRE_OVERVIEW_COPY.adder;

// A refusal stays in the passage's dialog. A successful mutation publishes its
// feedback and Undo through the passage's action.
function TaskDialog({
  task,
  passage,
  contents,
  onSave,
  finalFocus,
  onClosed,
}: {
  // The task to edit. Without one, the dialog adds a task.
  readonly task?: Task | undefined;
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly onSave: PassageChanges["runOn"];
  readonly finalFocus: () => boolean;
  readonly onClosed: () => void;
}): JSX.Element {
  const { id, type } = passage;
  const words = PASSAGES_COPY.wordsOf(type);
  let title = GRIMOIRE_OVERVIEW_COPY.addTo(passage);
  let initial = "";
  let submitLabel: string = ADD_COPY.add;
  let busyLabel: string = ADD_COPY.adding;
  let initialCadence: Cadence | undefined;
  if (task !== undefined) {
    title = words.editTask;
    submitLabel = PASSAGES_COPY.saveEdit;
    initial = task.text;
    busyLabel = TASK_EDIT_COPY.saving;
    if (type === "task" && task.recurring) {
      initialCadence = task.cadence;
    }
  }

  function validate(text: string): ReturnType<ValidateText> {
    return validateNewText(contents, text, initial);
  }
  // The change that saves a draft, or undefined when it changes nothing.
  function changeOf({ text, cadence }: TaskDraft): TaskChange | undefined {
    if (task === undefined) {
      return {
        kind: "add",
        text,
        ...(cadence !== undefined && { cadence }),
      };
    }
    const hasCadenceChanged = type === "task" && cadence !== initialCadence;
    if (text === task.text && !hasCadenceChanged) {
      return undefined;
    }
    return {
      kind: "edit",
      id: task.id,
      text,
      ...(hasCadenceChanged && { cadence: cadence ?? null }),
    };
  }
  return (
    <TaskFormDialog
      title={title}
      closeLabel={PASSAGES_COPY.close}
      initiallyOpen={true}
      finalFocus={finalFocus}
      onClosed={onClosed}
      label={words.task}
      initial={initial}
      validate={validate}
      onSave={(draft: TaskDraft, refuse: Refuse): Promise<boolean> => {
        const change = changeOf(draft);
        if (change === undefined) {
          return Promise.resolve(true);
        }
        return onSave(id, change, {
          status: PASSAGES_COPY.changed(change, type),
          formProblem: refuse,
        });
      }}
      defaultCadence={initialCadence}
      offerCadence={type === "task"}
      cancelLabel={PASSAGES_COPY.cancel}
      submitLabel={submitLabel}
      busyLabel={busyLabel}
    />
  );
}

export { TaskDialog };
