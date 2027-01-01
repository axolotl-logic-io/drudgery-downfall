"use client";

import type { Route } from "next";
import { useTranslations } from "next-intl";
import { type ComponentProps, type JSX, type ReactNode, type SubmitEvent, useState } from "react";
import type { Label } from "@/domain/features/passages/label.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import type { Schedule } from "@/domain/features/schedules/schedule.ts";
import { firstSchedule, isSameSchedule, scheduleAs } from "@/rules/features/schedules/schedule.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { TextField } from "@/web/base/field.tsx";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert, FormStatus } from "@/web/base/form-message.tsx";
import { SegmentedChoice } from "@/web/base/segmented-choice.tsx";
import { LabelField } from "@/web/features/passages/label-field.tsx";
import { PassageLink } from "@/web/features/passages/passage-link.tsx";
import type { Refuse, TaskDraft } from "@/web/features/passages/task-draft.ts";
import { type ValidateText, validateLabel } from "@/web/features/passages/task-editor.ts";
import { useTaskText } from "@/web/features/passages/use-task-text.ts";
import { ScheduleFields } from "@/web/features/schedules/schedule-fields.tsx";
import { useSavingDialog } from "@/web/shared/use-form-dialog.ts";

/** The other kind that the task can have. */
interface KindChange {
  readonly kind: "habit" | "task";
  /** What happens to a saved task that gets this kind. */
  readonly hint?: string | undefined;
  readonly submitLabel?: string | undefined;
}

/** One-off is first, because a new task is one-off unless someone chooses otherwise. */
const TASK_KINDS = ["task", "habit"] as const;

function TaskFormDialog({
  label: textLabel,
  initial = "",
  validate,
  onSave,
  kind: firstKind,
  kindChange,
  defaultSchedule = firstSchedule(firstKind),
  labels,
  defaultLabel = "",
  blocked = false,
  after,
  passageHref,
  initiallyOpen = false,
  onClosed,
  cancelLabel,
  submitLabel,
  busyLabel,
  ...dialog
}: Pick<
  ComponentProps<typeof FormDialog>,
  "title" | "closeLabel" | "trigger" | "finalFocus" | "onClosed"
> & {
  readonly label: string;
  readonly initial?: string;
  readonly validate: (
    text: string,
    label: string | null,
    kind: PassageKind,
  ) => ReturnType<ValidateText>;
  readonly onSave: (draft: TaskDraft, refuse: Refuse) => Promise<boolean>;
  readonly kind: PassageKind;
  /** Without it, the form doesn't offer another kind. */
  readonly kindChange?: KindChange | undefined;
  readonly defaultSchedule?: Schedule | undefined;
  /** The labels of the item's goal. Without them, the form has no label field. */
  readonly labels?: readonly Label[] | undefined;
  readonly defaultLabel?: string | undefined;
  readonly blocked?: boolean;
  readonly after?: ReactNode;
  readonly passageHref?: Route | undefined;
  readonly initiallyOpen?: boolean;
  readonly cancelLabel: string;
  readonly submitLabel: string;
  readonly busyLabel?: string;
}): JSX.Element {
  const t = useTranslations();
  const [kind, setKind] = useState(firstKind);
  const [label, setLabel] = useState(defaultLabel);
  const [labelProblem, setLabelProblem] = useState<string | undefined>();
  const { text, invalid, problem, setProblem, clearProblem, inputRef, write, check, reset } =
    useTaskText((value) => {
      const checked = validateLabel(t, label);
      return validate(value, "problem" in checked ? null : checked.label, kind);
    }, initial);
  const [schedule, setSchedule] = useState(defaultSchedule);
  const { frame, busy: saving, close, submitted, save } = useSavingDialog({ initiallyOpen });
  const busy = blocked || saving;
  const chosenChange = kind === firstKind ? undefined : kindChange;
  function chooseKind(next: PassageKind): void {
    setKind(next);
    setSchedule(next === firstKind ? defaultSchedule : scheduleAs(next, schedule));
    clearProblem();
  }
  function discardDraft(): void {
    reset();
    setKind(firstKind);
    setSchedule(defaultSchedule);
    setLabel(defaultLabel);
    setLabelProblem(undefined);
    onClosed?.();
  }
  async function send(draft: TaskDraft): Promise<void> {
    if (!(await save(() => onSave(draft, setProblem)))) {
      inputRef.current?.focus();
    }
  }
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    if (submitted(event) === undefined || blocked) {
      return;
    }
    const checkedLabel = validateLabel(t, label);
    setLabelProblem("problem" in checkedLabel ? checkedLabel.problem : undefined);
    const checked = check();
    if (checked !== undefined && "label" in checkedLabel) {
      reportAsyncEventFailure(send({ text: checked, kind, schedule, label: checkedLabel.label }));
    }
  }
  return (
    <FormDialog
      {...dialog}
      {...frame}
      onClosed={discardDraft}
      initialFocus={(): false => {
        inputRef.current?.focus();
        if (initial !== "") {
          inputRef.current?.select();
        }
        return false;
      }}
    >
      <form className="grid min-w-0 gap-3" noValidate={true} onSubmit={submit}>
        <TextField
          label={textLabel}
          autoComplete="off"
          name="text"
          value={text}
          onChange={write}
          error={invalid}
          readOnly={busy}
          ref={inputRef}
        />
        {after}
        {labels !== undefined && (
          <LabelField
            labels={labels}
            value={label}
            onChange={(next: string): void => {
              setLabel(next);
              setLabelProblem(undefined);
              clearProblem();
            }}
            error={labelProblem}
            readOnly={busy}
          />
        )}
        {passageHref !== undefined && (
          <PassageLink
            href={passageHref}
            text={initial}
            edited={
              text !== initial ||
              kind !== firstKind ||
              label !== defaultLabel ||
              !isSameSchedule(schedule, defaultSchedule)
            }
            onLeave={(): void => {
              // Otherwise the dialog is still open when Back returns to it.
              close();
            }}
          />
        )}
        {kindChange !== undefined && (
          <div className="grid gap-2">
            <SegmentedChoice
              label={t("passages.fields.kind")}
              segments={TASK_KINDS.map((value) => ({
                value,
                label: t(`passages.kinds.${value}`),
              }))}
              value={kind === "habit" ? "habit" : "task"}
              disabled={busy}
              onChoose={chooseKind}
            />
            <FieldHint aria-live="polite">{chosenChange?.hint}</FieldHint>
          </div>
        )}
        <ScheduleFields kind={kind} schedule={schedule} onChange={setSchedule} disabled={busy} />
        {problem !== undefined && <Alert>{problem}</Alert>}
        {busyLabel !== undefined && (
          <FormStatus icon="more">{saving === true && busyLabel}</FormStatus>
        )}
        <DialogActions>
          <DialogCancel disabled={saving}>{cancelLabel}</DialogCancel>
          <Button busy={busy} type="submit">
            {chosenChange?.submitLabel ?? submitLabel}
          </Button>
        </DialogActions>
      </form>
    </FormDialog>
  );
}

export { TaskFormDialog };
