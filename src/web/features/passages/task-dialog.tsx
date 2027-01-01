"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps, JSX } from "react";
import type { Label } from "@/domain/features/passages/label.ts";
import type { Passage, PassageKind } from "@/domain/features/passages/passage.ts";
import type { Task, TaskChange } from "@/domain/features/passages/task.ts";
import { firstSchedule, isSameSchedule, scheduleOf } from "@/rules/features/schedules/schedule.ts";
import { changeStatus } from "@/web/features/passages/change-status.ts";
import { itemWords } from "@/web/features/passages/item-words.ts";
import { otherTaskKind } from "@/web/features/passages/other-task-list.ts";
import type { Refuse, TaskDraft } from "@/web/features/passages/task-draft.ts";
import { type ValidateText, validateNewText } from "@/web/features/passages/task-editor.ts";
import { TaskFormDialog } from "@/web/features/passages/task-form-dialog.tsx";
import type { PassageChanges } from "@/web/features/passages/use-passage-changes.ts";

function TaskDialog({
  task,
  passage,
  other,
  passageHref,
  contents,
  labels,
  label = null,
  onSave,
  finalFocus,
  onClosed,
}: {
  readonly task?: Task | undefined;
  readonly passage: Passage;
  /** The goal's list for the other kind of task. With it, the form has a choice of kind. */
  readonly other?:
    | { readonly passage: Passage; readonly contents?: readonly Task[] | undefined }
    | undefined;
  /** Left out on the passage's own page. */
  readonly passageHref?: ComponentProps<typeof TaskFormDialog>["passageHref"];
  readonly contents: readonly Task[];
  /** The labels to choose from for an item that exists. A new one has no label field. */
  readonly labels?: readonly Label[] | undefined;
  /** The label that a new item gets. */
  readonly label?: string | null | undefined;
  readonly onSave: PassageChanges["runOn"];
  readonly finalFocus: () => boolean;
  readonly onClosed: () => void;
}): JSX.Element {
  const t = useTranslations();
  const { id, type } = passage;
  const words = itemWords(type);
  let title: string = t(`${words}.addTask`);
  let initial = "";
  let submitLabel: string = t("goalOverview.adder.add");
  let busyLabel: string = t("goalOverview.adder.adding");
  let initialSchedule = firstSchedule(type);
  let initialLabel = label;
  if (task !== undefined) {
    title = t(`${words}.editTask`);
    submitLabel = t("passages.saveEdit");
    initial = task.text;
    busyLabel = t("taskEdit.saving");
    initialLabel = task.label?.name ?? null;
    initialSchedule = scheduleOf(task);
  }

  const otherKind = other === undefined ? undefined : otherTaskKind(type);
  function validate(
    text: string,
    chosen: string | null,
    kind: PassageKind,
  ): ReturnType<ValidateText> {
    const list = kind === type ? contents : (other?.contents ?? []);
    return validateNewText(
      t,
      list.filter((each) => each.id !== task?.id),
      text,
      chosen,
    );
  }
  /** What the form says once someone chooses the other kind for a saved task. */
  function turnText(kind: "habit" | "task"): { hint?: string; submitLabel?: string } {
    if (task === undefined) {
      return {};
    }
    if (kind === "habit") {
      return { hint: t("passages.turnsInto.habit") };
    }
    return {
      hint: t("passages.turnsInto.task", { finished: String(task.checkedOff) }),
      submitLabel: t("passages.endStreak"),
    };
  }
  function changeOf({ text, kind, schedule, label: chosen }: TaskDraft): TaskChange | undefined {
    if (task === undefined) {
      return {
        kind: "add",
        text,
        ...(chosen !== null && { label: chosen }),
        schedule,
      };
    }
    const hasScheduleChanged = !isSameSchedule(schedule, initialSchedule);
    const hasLabelChanged = chosen !== initialLabel;
    const destination = kind === type ? undefined : other?.passage.id;
    const isSame = text === task.text && !hasScheduleChanged && !hasLabelChanged;
    if (isSame && destination === undefined) {
      return undefined;
    }
    return {
      kind: "edit",
      id: task.id,
      text,
      ...(hasScheduleChanged && { schedule }),
      ...(hasLabelChanged && { label: chosen }),
      ...(destination !== undefined && { destination }),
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
      passageHref={task === undefined ? undefined : passageHref}
      validate={validate}
      onSave={(draft: TaskDraft, refuse: Refuse): Promise<boolean> => {
        const change = changeOf(draft);
        if (change === undefined) {
          return Promise.resolve(true);
        }
        // A new task goes straight to the list of its kind. A saved one starts from its own list.
        const list = task === undefined && draft.kind !== type ? other?.passage.id : id;
        return onSave(list ?? id, change, {
          status: changeStatus(t, change, type),
          formProblem: refuse,
        });
      }}
      kind={type}
      kindChange={otherKind && { kind: otherKind, ...turnText(otherKind) }}
      defaultSchedule={initialSchedule}
      labels={task === undefined ? undefined : labels}
      defaultLabel={initialLabel ?? ""}
      cancelLabel={t("passages.cancel")}
      submitLabel={submitLabel}
      busyLabel={busyLabel}
    />
  );
}

export { TaskDialog };
