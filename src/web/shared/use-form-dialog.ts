import { type SubmitEvent, useState } from "react";
import type { SavedAction, ShownProblem } from "@/domain/shared/action-result.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import {
  type ActionOutcome,
  type Send,
  type UseAction,
  useAction,
} from "@/web/shared/use-action.ts";

interface FormDialogOptions {
  readonly initiallyOpen?: boolean;
  /** Whether something else has to finish before this form can be sent. */
  readonly blocked?: boolean;
  /** Resets what the dialog's own fields keep, each time the person opens it. */
  readonly onOpen?: () => void;
}

interface FormDialogControl {
  /** The props that a `FormDialog` takes from here. */
  readonly frame: {
    readonly open: boolean;
    readonly onOpenChange: (open: boolean) => void;
    readonly closeDisabled: boolean;
  };
  readonly busy: boolean;
  readonly close: () => void;
  readonly problem: ShownProblem | undefined;
  readonly refuse: (text: string, field?: string) => void;
  readonly clearProblem: () => void;
  /** Answers the submitted form, or nothing while the dialog is busy. */
  readonly submitted: (event: SubmitEvent<HTMLFormElement>) => HTMLFormElement | undefined;
}

type ShowProblem = (problem: ShownProblem | undefined) => void;

function useDialogControl(
  isSending: boolean,
  [problem, showProblem]: readonly [ShownProblem | undefined, ShowProblem],
  { initiallyOpen = false, blocked = false, onOpen }: FormDialogOptions,
): FormDialogControl {
  const [open, setOpen] = useState(initiallyOpen);
  const busy = isSending || blocked;
  function clearProblem(): void {
    showProblem(undefined);
  }
  function onOpenChange(shouldOpen: boolean): void {
    if (shouldOpen) {
      clearProblem();
      onOpen?.();
    }
    setOpen(shouldOpen);
  }
  function close(): void {
    setOpen(false);
  }
  function refuse(text: string, field?: string): void {
    showProblem({ kind: "problem", text, ...(field !== undefined && { field }) });
  }
  function submitted(event: SubmitEvent<HTMLFormElement>): HTMLFormElement | undefined {
    event.preventDefault();
    return busy ? undefined : event.currentTarget;
  }
  return {
    frame: { open, onOpenChange, closeDisabled: busy },
    busy,
    close,
    problem,
    refuse,
    clearProblem,
    submitted,
  };
}

/**
 * Runs a dialog whose form sends a Server Action. It shows a problem in the
 * dialog, and closes the dialog once the action saves. `failed` says that the
 * action got no answer. `run` and `start` work as they do in `useAction`, and an
 * outcome's `onSaved` and `onProblem` add to what the dialog does.
 */
function useFormDialog(
  failed: string,
  { onOpen, ...options }: FormDialogOptions = {},
): FormDialogControl & Pick<UseAction, "run" | "start"> & { readonly sending: boolean } {
  const problemState = useState<ShownProblem | undefined>();
  const [, showProblem] = problemState;
  const action = useAction(failed, { onProblem: showProblem });
  const control = useDialogControl(action.busy, problemState, {
    ...options,
    onOpen: (): void => {
      action.clearNotice();
      onOpen?.();
    },
  });
  function hasSaved<Saved extends SavedAction>(
    send: Send<Saved>,
    outcome: ActionOutcome<Saved> = {},
  ): Promise<boolean> {
    return action.run(send, {
      ...outcome,
      onSaved: (saved: Saved): void => {
        control.close();
        outcome.onSaved?.(saved);
      },
      onProblem: (problem: ShownProblem): void => {
        showProblem(problem);
        outcome.onProblem?.(problem);
      },
    });
  }
  function start<Saved extends SavedAction>(
    send: Send<Saved>,
    outcome?: ActionOutcome<Saved>,
  ): void {
    reportAsyncEventFailure(hasSaved(send, outcome));
  }
  return { ...control, sending: action.busy, run: hasSaved, start };
}

/**
 * Runs a dialog whose form saves through something else, such as a passage's
 * changes. `save` sends them, and closes the dialog if they were saved.
 */
function useSavingDialog(options: FormDialogOptions = {}): FormDialogControl & {
  readonly save: (send: () => Promise<boolean>) => Promise<boolean>;
} {
  const [isSaving, setIsSaving] = useState(false);
  const problemState = useState<ShownProblem | undefined>();
  const control = useDialogControl(isSaving, problemState, options);
  async function hasSaved(didSave: () => Promise<boolean>): Promise<boolean> {
    control.clearProblem();
    setIsSaving(true);
    const isSaved = await didSave().finally(() => {
      setIsSaving(false);
    });
    if (isSaved) {
      control.close();
    }
    return isSaved;
  }
  return { ...control, save: hasSaved };
}

export { useFormDialog, useSavingDialog };
