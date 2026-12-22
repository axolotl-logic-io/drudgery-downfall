"use client";

import { type JSX, type RefObject, useCallback } from "react";
import type { EditorOptions } from "@/components/features/passages/editable-list-contract.ts";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import { TASK_EDITOR } from "@/components/features/passages/task-editor.ts";
import { EDITABLE_LIST_COPY } from "@/copy/editable-list.ts";
import { GRIMOIRE_OVERVIEW_COPY } from "@/copy/grimoire-overview.ts";
import { PASSAGES_COPY } from "@/copy/passages.ts";
import type { Passage } from "@/domain/passages/passage.ts";
import type { Task, TaskChange } from "@/domain/passages/task.ts";
import type { Cadence } from "@/domain/streaks/streaks.ts";
import type { PassageChanges } from "@/hooks/use-passage-changes.ts";
import { hasSameText } from "@/shared/rules/passages/task-text.ts";

import { TaskComposer } from "./task-composer.tsx";

const ADD_COPY: typeof GRIMOIRE_OVERVIEW_COPY.adder =
  GRIMOIRE_OVERVIEW_COPY.adder;

type TaskDialogChoice =
  | { readonly kind: "add" }
  | {
      readonly kind: "edit";
      readonly item: Task;
      readonly opener: HTMLElement;
    };

// A refusal stays in the scroll's dialog. A successful mutation
// publishes its feedback and Undo through the scroll's action.
function TaskDialog({
  choice,
  list,
  contents,
  run,
  fallback,
  onClose,
}: {
  readonly choice: TaskDialogChoice;
  readonly list: Passage;
  readonly contents: readonly Task[];
  readonly run: PassageChanges["runOn"];
  readonly fallback: RefObject<HTMLElement | null>;
  readonly onClose: () => void;
}): JSX.Element {
  const { id, type, name } = list;
  let title = GRIMOIRE_OVERVIEW_COPY.addTo(name);
  let initial = "";
  let submitLabel: string = ADD_COPY.add;
  let pending: string = ADD_COPY.adding;
  let initialCadence: Cadence | undefined;
  if (choice.kind === "edit") {
    ({ label: title, save: submitLabel } = TASK_EDITOR);
    initial = choice.item.text;
    pending = EDITABLE_LIST_COPY.saving;
    if (type === "task" && choice.item.recurring) {
      initialCadence = choice.item.cadence;
    }
  }

  const validate = useCallback(
    (text: string): ReturnType<EditorOptions["validate"]> => {
      const checked = TASK_EDITOR.validate(text);
      if ("text" in checked && !hasSameText({ text: initial }, checked.text)) {
        const same = contents.find((item) => hasSameText(item, checked.text));
        if (same !== undefined) {
          return { problem: ADD_COPY.already(same.text, same.checkedOff) };
        }
      }
      return checked;
    },
    [contents, initial],
  );
  const save = useCallback(
    ({ text, cadence }: TaskDraft, refuse: Refuse): Promise<boolean> => {
      let change: TaskChange;
      if (choice.kind === "edit") {
        const hasCadenceChanged = type === "task" && cadence !== initialCadence;
        if (text === choice.item.text && !hasCadenceChanged) {
          return Promise.resolve(true);
        }
        change = {
          kind: "edit",
          id: choice.item.id,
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
      return run({ id, type }, change, { formProblem: refuse });
    },
    [choice, id, initialCadence, run, type],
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
      field={{ label: ADD_COPY.text, maxLength: TASK_EDITOR.maxLength }}
      validate={validate}
      save={save}
      defaultCadence={initialCadence}
      offerCadence={type === "task"}
      dialog={{
        cancelLabel: PASSAGES_COPY.cancel,
        submitLabel,
        pending,
        modal: {
          title,
          closeLabel: PASSAGES_COPY.close,
          trigger: null,
          initiallyOpen: true,
          onCloseAutoFocus: closed,
        },
      }}
    />
  );
}

export { TaskDialog };
