"use client";

import { type JSX, type RefObject, useCallback } from "react";
import { TaskComposer } from "@/components/features/passages/task-composer.tsx";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import {
  type ValidateText,
  validateNewText,
} from "@/components/features/passages/task-editor.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/features/grimoires/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { TASK_EDIT_COPY } from "@/copy/features/passages/task-edit.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskChange } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";

const ADD_COPY: typeof GRIMOIRE_OVERVIEW_COPY.adder =
  GRIMOIRE_OVERVIEW_COPY.adder;

type TaskDialogChoice =
  | { readonly kind: "add" }
  | {
      readonly kind: "edit";
      readonly task: Task;
      readonly opener: HTMLElement;
    };

// A refusal stays in the passage's dialog. A successful mutation publishes its
// feedback and Undo through the passage's action.
function TaskDialog({
  choice,
  passage,
  contents,
  onSave,
  fallback,
  onClose,
}: {
  readonly choice: TaskDialogChoice;
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly onSave: PassageChanges["runOn"];
  readonly fallback: RefObject<HTMLElement | null>;
  readonly onClose: () => void;
}): JSX.Element {
  const { id, type } = passage;
  const words = PASSAGES_COPY.wordsOf(type);
  let title = GRIMOIRE_OVERVIEW_COPY.addTo(passage);
  let initial = "";
  let submitLabel: string = ADD_COPY.add;
  let busyLabel: string = ADD_COPY.adding;
  let initialCadence: Cadence | undefined;
  if (choice.kind === "edit") {
    title = words.editTask;
    submitLabel = PASSAGES_COPY.saveEdit;
    initial = choice.task.text;
    busyLabel = TASK_EDIT_COPY.saving;
    if (type === "task" && choice.task.recurring) {
      initialCadence = choice.task.cadence;
    }
  }

  function validate(text: string): ReturnType<ValidateText> {
    return validateNewText(contents, text, initial);
  }
  const save = useCallback(
    ({ text, cadence }: TaskDraft, refuse: Refuse): Promise<boolean> => {
      let change: TaskChange;
      if (choice.kind === "edit") {
        const hasCadenceChanged = type === "task" && cadence !== initialCadence;
        if (text === choice.task.text && !hasCadenceChanged) {
          return Promise.resolve(true);
        }
        change = {
          kind: "edit",
          id: choice.task.id,
          text,
          ...(hasCadenceChanged && { cadence: cadence ?? null }),
        };
      } else {
        change = {
          kind: "add",
          text,
          ...(cadence !== undefined && { cadence }),
        };
      }
      return onSave(id, change, {
        status: PASSAGES_COPY.changed(change, type),
        formProblem: refuse,
      });
    },
    [choice, id, initialCadence, onSave, type],
  );
  const closed = useCallback((): false => {
    if (choice.kind === "edit" && choice.opener.isConnected) {
      choice.opener.focus();
    }
    if (choice.kind === "add" || document.activeElement !== choice.opener) {
      fallback.current?.focus();
    }
    onClose();
    return false;
  }, [fallback, choice, onClose]);
  return (
    <TaskComposer
      initial={initial}
      field={{ label: words.task }}
      validate={validate}
      onSave={save}
      defaultCadence={initialCadence}
      offerCadence={type === "task"}
      dialog={{
        cancelLabel: PASSAGES_COPY.cancel,
        submitLabel,
        busyLabel,
        title,
        closeLabel: PASSAGES_COPY.close,
        trigger: null,
        initiallyOpen: true,
        finalFocus: closed,
      }}
    />
  );
}

export { TaskDialog };
