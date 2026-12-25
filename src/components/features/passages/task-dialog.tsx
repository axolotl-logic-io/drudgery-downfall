"use client";

import { useTranslations } from "next-intl";
import type { JSX } from "react";
import { changeStatus } from "@/components/features/passages/change-status.ts";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import {
  type ValidateText,
  validateNewText,
} from "@/components/features/passages/task-editor.ts";
import { TaskFormDialog } from "@/components/features/passages/task-form-dialog.tsx";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Task, TaskChange } from "@/domain/features/passages/task.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { PassageChanges } from "@/hooks/features/passages/use-passage-changes.ts";
import { itemWords } from "@/util/features/passages/item-words.ts";

function TaskDialog({
  task,
  passage,
  contents,
  onSave,
  finalFocus,
  onClosed,
}: {
  readonly task?: Task | undefined;
  readonly passage: Passage;
  readonly contents: readonly Task[];
  readonly onSave: PassageChanges["runOn"];
  readonly finalFocus: () => boolean;
  readonly onClosed: () => void;
}): JSX.Element {
  const t = useTranslations();
  const { id, type } = passage;
  const words = itemWords(type);
  let title: string = t(`${words}.addTo`, { passage: passage.name });
  let initial = "";
  let submitLabel: string = t("grimoireOverview.adder.add");
  let busyLabel: string = t("grimoireOverview.adder.adding");
  let initialCadence: Cadence | undefined;
  if (task !== undefined) {
    title = t(`${words}.editTask`);
    submitLabel = t("passages.saveEdit");
    initial = task.text;
    busyLabel = t("taskEdit.saving");
    if (type === "task" && task.recurring) {
      initialCadence = task.cadence;
    }
  }

  function validate(text: string): ReturnType<ValidateText> {
    return validateNewText(t, contents, text, initial);
  }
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
      closeLabel={t("passages.close")}
      initiallyOpen={true}
      finalFocus={finalFocus}
      onClosed={onClosed}
      label={t(`${words}.task`)}
      initial={initial}
      validate={validate}
      onSave={(draft: TaskDraft, refuse: Refuse): Promise<boolean> => {
        const change = changeOf(draft);
        if (change === undefined) {
          return Promise.resolve(true);
        }
        return onSave(id, change, {
          status: changeStatus(t, change, type),
          formProblem: refuse,
        });
      }}
      defaultCadence={initialCadence}
      offerCadence={type === "task"}
      cancelLabel={t("passages.cancel")}
      submitLabel={submitLabel}
      busyLabel={busyLabel}
    />
  );
}

export { TaskDialog };
