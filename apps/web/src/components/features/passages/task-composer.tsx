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
import type { EditorOptions } from "@/components/features/passages/editable-list-contract.ts";
import type {
  Refuse,
  TaskDraft,
} from "@/components/features/passages/task-draft.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";

interface ComposerProps {
  readonly field: Pick<
    ComponentProps<typeof TextField>,
    "label" | "hint" | "placeholder" | "maxLength"
  >;
  readonly initial?: string;
  readonly validate: EditorOptions["validate"];
  readonly save: (draft: TaskDraft, refuse: Refuse) => Promise<boolean>;
  readonly defaultCadence?: Cadence | undefined;
  readonly offerCadence?: boolean;
  readonly blocked?: boolean;
  readonly before?: ReactNode;
  readonly after?: ReactNode;
}

interface ComposerDialog
  extends Pick<
    ComponentProps<typeof FormDialog>,
    "title" | "closeLabel" | "trigger" | "onCloseAutoFocus"
  > {
  readonly initiallyOpen?: boolean;
  readonly cancelLabel: string;
  readonly submitLabel: string;
  readonly pending?: string;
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
  send,
  body,
  problem,
}: {
  readonly busy: boolean;
  readonly repeat: { readonly save: string; readonly saving: string };
  readonly send: (event: SubmitEvent<HTMLFormElement>) => void;
  readonly body: ReactNode;
  readonly problem: string | undefined;
}): JSX.Element {
  return (
    <>
      <Stack as="form" gap={3} noValidate={true} onSubmit={send}>
        {body}
        <div className="flex flex-wrap gap-2">
          <Button
            busy={busy}
            className="grid grid-cols-quick-add-action before:col-start-1 before:row-start-1"
            disabled={busy}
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
  save,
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
  const [saving, setSaving] = useState(false);
  const savingRef = useRef<boolean>(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = blocked === true || saving;

  const focusText = useCallback((): void => {
    inputRef.current?.focus();
  }, []);

  const write = useCallback((event: ChangeEvent<HTMLInputElement>): void => {
    setText(event.currentTarget.value);
    setInvalid(undefined);
    setProblem(undefined);
  }, []);
  const changeOpen = useCallback((shouldOpen: boolean): void => {
    if (savingRef.current) {
      return;
    }
    setOpen(shouldOpen);
  }, []);
  const closeFocus = dialog?.onCloseAutoFocus;
  const reset = useCallback((): boolean | HTMLElement => {
    setText(initial);
    setInvalid(undefined);
    setProblem(undefined);
    setCadence(defaultCadence);
    return closeFocus?.() ?? true;
  }, [closeFocus, defaultCadence, initial]);
  const opened = useCallback((): boolean => {
    focusText();
    if (initial !== "") {
      inputRef.current?.select();
    }
    return false;
  }, [focusText, initial]);
  const isRepeatForm = dialog === undefined;
  const send = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      event.preventDefault();
      if (busy === true || savingRef.current) {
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

      savingRef.current = true;
      setSaving(true);
      if (isRepeatForm) {
        focusText();
        setText("");
      }
      function finish(wasSaved: boolean): void {
        if (wasSaved) {
          setOpen(false);
        } else if (isRepeatForm) {
          setText((newer) => newer || text);
        } else {
          focusText();
        }
      }
      function settle(): void {
        savingRef.current = false;
        setSaving(false);
      }
      const draft = { text: checked.text, cadence };
      reportAsyncEventFailure(
        Promise.resolve()
          .then(() => save(draft, setProblem))
          .then(finish)
          .finally(settle),
      );
    },
    [busy, cadence, focusText, isRepeatForm, save, text, validate],
  );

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
        send={send}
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
      onOpenAutoFocus={opened}
      onCloseAutoFocus={reset}
    >
      <form className="grid min-w-0 gap-3" noValidate={true} onSubmit={send}>
        {body}
        {problem !== undefined && <Alert>{problem}</Alert>}
        {dialog.pending !== undefined && (
          <FormStatus icon="more">
            {saving === true && dialog.pending}
          </FormStatus>
        )}
        <DialogActions>
          <DialogCancel disabled={saving}>{dialog.cancelLabel}</DialogCancel>
          <Button busy={busy} disabled={busy} type="submit">
            {dialog.submitLabel}
          </Button>
        </DialogActions>
      </form>
    </FormDialog>
  );
}

export { TaskComposer };
