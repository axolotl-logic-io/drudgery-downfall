"use client";

import {
  type ChangeEvent,
  type ComponentProps,
  type JSX,
  type ReactNode,
  type SubmitEvent,
  useCallback,
  useRef,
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
import { Stack } from "@/components/base/stack.tsx";
import { CadenceMenu } from "@/components/features/passages/cadence-menu.tsx";
import type { EditorOptions } from "@/components/features/passages/editor-options.ts";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import { useOneSave } from "@/hooks/features/passages/use-one-save.ts";

interface ComposerProps {
  readonly field: Pick<
    ComponentProps<typeof TextField>,
    "label" | "hint" | "placeholder"
  >;
  readonly initial?: string;
  readonly validate: EditorOptions["validate"];
  readonly onSave: (draft: TaskDraft, refuse: Refuse) => Promise<boolean>;
  readonly defaultCadence?: Cadence | undefined;
  readonly offerCadence?: boolean;
  readonly blocked?: boolean;
  readonly before?: ReactNode;
  readonly after?: ReactNode;
}

interface ComposerDialog
  extends Pick<
    ComponentProps<typeof FormDialog>,
    "title" | "closeLabel" | "trigger" | "finalFocus"
  > {
  readonly initiallyOpen?: boolean;
  readonly cancelLabel: string;
  readonly submitLabel: string;
  readonly busyLabel?: string;
}

type TaskComposerProps = ComposerProps &
  (
    | {
        readonly dialog: ComposerDialog;
        readonly repeat?: undefined;
      }
    | {
        readonly dialog?: undefined;
        readonly repeat: { readonly save: string; readonly saving: string };
      }
  );

function RepeatTaskForm({
  busy,
  repeat,
  onSubmit,
  body,
  problem,
}: {
  readonly busy: boolean;
  readonly repeat: { readonly save: string; readonly saving: string };
  readonly onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
  readonly body: ReactNode;
  readonly problem: string | undefined;
}): JSX.Element {
  return (
    <>
      <Stack as="form" gap={3} noValidate={true} onSubmit={onSubmit}>
        {body}
        <div className="flex flex-wrap gap-2">
          <Button
            busy={busy}
            className="grid grid-cols-quick-add-action before:col-start-1 before:row-start-1"
            type="submit"
          >
            <span
              aria-hidden={busy}
              className="col-span-2 col-start-1 row-start-1 aria-hidden:invisible"
            >
              {repeat.save}
            </span>
            <span
              aria-hidden={!busy}
              className="col-start-2 row-start-1 aria-hidden:invisible"
            >
              {repeat.saving}
            </span>
          </Button>
        </div>
      </Stack>
      {problem !== undefined && <Alert>{problem}</Alert>}
    </>
  );
}

// Enter text and save through the caller. A dialog closes on save. Quick
// Add clears the entry immediately while keeping its destination controls
// available.
function TaskComposer({
  field,
  initial = "",
  validate,
  onSave,
  defaultCadence,
  offerCadence,
  blocked = false,
  before,
  after,
  dialog,
  repeat,
}: TaskComposerProps): JSX.Element {
  const [open, setOpen] = useState(dialog?.initiallyOpen ?? false);
  const [text, setText] = useState(initial);
  const [invalid, setInvalid] = useState<string | undefined>(undefined);
  const [problem, setProblem] = useState<string | undefined>(undefined);
  const [cadence, setCadence] = useState(defaultCadence);
  const { saving, sendOne } = useOneSave();
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = blocked === true || saving;

  const focusText = useCallback((): void => {
    inputRef.current?.focus();
  }, []);

  function write(event: ChangeEvent<HTMLInputElement>): void {
    setText(event.currentTarget.value);
    setInvalid(undefined);
    setProblem(undefined);
  }
  function changeOpen(shouldOpen: boolean): void {
    if (saving) {
      return;
    }
    setOpen(shouldOpen);
  }
  const closeFocus = dialog?.finalFocus;
  function reset(): boolean | HTMLElement {
    setText(initial);
    setInvalid(undefined);
    setProblem(undefined);
    setCadence(defaultCadence);
    return closeFocus?.() ?? true;
  }
  const opened = useCallback((): boolean => {
    focusText();
    if (initial !== "") {
      inputRef.current?.select();
    }
    return false;
  }, [focusText, initial]);
  const isRepeatForm = dialog === undefined;
  function send(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy === true) {
      return;
    }
    const checked = validate(text);
    if ("problem" in checked) {
      setInvalid(checked.problem);
      focusText();
      return;
    }
    setInvalid(undefined);
    setProblem(undefined);

    if (isRepeatForm) {
      focusText();
      setText("");
    }
    function finish(wasSaved: boolean | undefined): void {
      if (wasSaved === undefined) {
        return;
      }
      if (wasSaved) {
        setOpen(false);
      } else if (isRepeatForm) {
        setText((newer) => newer || text);
      } else {
        focusText();
      }
    }
    const draft = { text: checked.text, cadence };
    reportAsyncEventFailure(
      sendOne(() => onSave(draft, setProblem)).then(finish),
    );
  }

  const body = (
    <>
      {before}
      <TextField
        {...field}
        autoComplete="off"
        name="text"
        value={text}
        onChange={write}
        error={invalid}
        readOnly={dialog !== undefined && busy}
        ref={inputRef}
      />
      {after}
      {offerCadence === true && (
        <CadenceMenu
          cadence={cadence}
          onChange={setCadence}
          inputRef={inputRef}
          disabled={busy}
          portal={true}
          startAligned={true}
        />
      )}
    </>
  );
  if (dialog === undefined) {
    return (
      <RepeatTaskForm
        busy={busy}
        repeat={repeat}
        onSubmit={send}
        body={body}
        problem={problem}
      />
    );
  }

  return (
    <FormDialog
      title={dialog.title}
      closeLabel={dialog.closeLabel}
      closeDisabled={saving}
      trigger={dialog.trigger}
      open={open}
      onOpenChange={changeOpen}
      initialFocus={opened}
      finalFocus={reset}
    >
      <form className="grid min-w-0 gap-3" noValidate={true} onSubmit={send}>
        {body}
        {problem !== undefined && <Alert>{problem}</Alert>}
        {dialog.busyLabel !== undefined && (
          <FormStatus icon="more">
            {saving === true && dialog.busyLabel}
          </FormStatus>
        )}
        <DialogActions>
          <DialogCancel disabled={saving}>{dialog.cancelLabel}</DialogCancel>
          <Button busy={busy} type="submit">
            {dialog.submitLabel}
          </Button>
        </DialogActions>
      </form>
    </FormDialog>
  );
}

export { TaskComposer };
