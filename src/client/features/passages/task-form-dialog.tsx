"use client";

import type { Route } from "next";
import {
  type ComponentProps,
  type JSX,
  type ReactNode,
  type SubmitEvent,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/client/base/async-event.ts";
import { Button } from "@/client/base/button.tsx";
import { DialogActions, DialogCancel } from "@/client/base/dialog-actions.tsx";
import { TextField } from "@/client/base/field.tsx";
import { FormDialog } from "@/client/base/form-dialog.tsx";
import { Alert, FormStatus } from "@/client/base/form-message.tsx";
import { CadenceMenu } from "@/client/features/passages/cadence-menu.tsx";
import { PassageLink } from "@/client/features/passages/passage-link.tsx";
import type {
  Refuse,
  TaskDraft,
} from "@/client/features/passages/task-draft.ts";
import type { ValidateText } from "@/client/features/passages/task-editor.ts";
import { useOneSave } from "@/client/features/passages/use-one-save.ts";
import { useTaskText } from "@/client/features/passages/use-task-text.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";

function TaskFormDialog({
  label,
  initial = "",
  validate,
  onSave,
  defaultCadence,
  offerCadence = false,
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
  readonly validate: ValidateText;
  readonly onSave: (draft: TaskDraft, refuse: Refuse) => Promise<boolean>;
  readonly defaultCadence?: Cadence | undefined;
  readonly offerCadence?: boolean;
  readonly blocked?: boolean;
  readonly after?: ReactNode;
  readonly passageHref?: Route | undefined;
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
        {passageHref !== undefined && (
          <PassageLink
            href={passageHref}
            text={initial}
            edited={text !== initial || cadence !== defaultCadence}
            onLeave={(): void => {
              // Otherwise the dialog is still open when Back returns to it.
              setOpen(false);
            }}
          />
        )}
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
