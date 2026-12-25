"use client";

import {
  type ComponentProps,
  type JSX,
  type ReactNode,
  type SubmitEvent,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { TextField } from "@/components/base/field.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert, FormStatus } from "@/components/base/form-message.tsx";
import { CadenceMenu } from "@/components/features/passages/cadence-menu.tsx";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import type { ValidateText } from "@/components/features/passages/task-editor.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { useOneSave } from "@/hooks/features/passages/use-one-save.ts";
import { useTaskText } from "@/hooks/features/passages/use-task-text.ts";

// Writes a task's text and saves it through the caller. The dialog closes once
// the text is saved, and a refusal keeps it open with the reason.
function TaskFormDialog({
  label,
  initial = "",
  validate,
  onSave,
  defaultCadence,
  offerCadence = false,
  blocked = false,
  after,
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
  readonly validate: ValidateText;
  readonly onSave: (draft: TaskDraft, refuse: Refuse) => Promise<boolean>;
  readonly defaultCadence?: Cadence | undefined;
  readonly offerCadence?: boolean;
  readonly blocked?: boolean;
  readonly after?: ReactNode;
  readonly initiallyOpen?: boolean;
  readonly cancelLabel: string;
  readonly submitLabel: string;
  readonly busyLabel?: string;
}): JSX.Element {
  const [open, setOpen] = useState(initiallyOpen);
  const { text, invalid, problem, setProblem, inputRef, write, check, reset } =
    useTaskText(validate, initial);
  const [cadence, setCadence] = useState(defaultCadence);
  const { saving, sendOne } = useOneSave();
  const busy = blocked || saving;
  function discardDraft(): void {
    reset();
    setCadence(defaultCadence);
    onClosed?.();
  }
  async function save(draft: TaskDraft): Promise<void> {
    if (await sendOne(() => onSave(draft, setProblem))) {
      setOpen(false);
    } else {
      inputRef.current?.focus();
    }
  }
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) {
      return;
    }
    const checked = check();
    if (checked !== undefined) {
      reportAsyncEventFailure(save({ text: checked, cadence }));
    }
  }
  return (
    <FormDialog
      {...dialog}
      closeDisabled={saving}
      open={open}
      onOpenChange={setOpen}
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
          label={label}
          autoComplete="off"
          name="text"
          value={text}
          onChange={write}
          error={invalid}
          readOnly={busy}
          ref={inputRef}
        />
        {after}
        {offerCadence === true && (
          <CadenceMenu
            cadence={cadence}
            onChange={setCadence}
            inputRef={inputRef}
            disabled={busy}
            align="start"
            portal={true}
          />
        )}
        {problem !== undefined && <Alert>{problem}</Alert>}
        {busyLabel !== undefined && (
          <FormStatus icon="more">{saving === true && busyLabel}</FormStatus>
        )}
        <DialogActions>
          <DialogCancel disabled={saving}>{cancelLabel}</DialogCancel>
          <Button busy={busy} type="submit">
            {submitLabel}
          </Button>
        </DialogActions>
      </form>
    </FormDialog>
  );
}

export { TaskFormDialog };
