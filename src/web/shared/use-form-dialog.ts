import { type SubmitEvent, useState } from "react";
import type { SavedAction, ShownProblem } from "@/domain/shared/action-result.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import {
  type ActionOutcome,
  type FieldProblems,
  type Send,
  type UseAction,
  useAction,
} from "@/web/shared/use-action.ts";
import { useNotification } from "@/web/shared/use-notification.ts";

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
  /** Answers the submitted form, or nothing while the dialog is busy. */
  readonly submitted: (event: SubmitEvent<HTMLFormElement>) => HTMLFormElement | undefined;
}

const NO_FIELDS: readonly string[] = [];

function useDialogControl(
  isSending: boolean,
  { initiallyOpen = false, blocked = false, onOpen }: FormDialogOptions,
): FormDialogControl {
  const [open, setOpen] = useState(initiallyOpen);
  const busy = isSending || blocked;
  function onOpenChange(shouldOpen: boolean): void {
    if (shouldOpen) {
      onOpen?.();
    }
    setOpen(shouldOpen);
  }
  function close(): void {
    setOpen(false);
  }
  function submitted(event: SubmitEvent<HTMLFormElement>): HTMLFormElement | undefined {
    event.preventDefault();
    return busy ? undefined : event.currentTarget;
  }
  return {
    frame: { open, onOpenChange, closeDisabled: busy },
    busy,
    close,
    submitted,
  };
}

interface FormDialog extends FormDialogControl, Pick<UseAction, "run" | "start"> {
  readonly sending: boolean;
  /** The problem with one of the form's `fields`. */
  readonly problem: ShownProblem | undefined;
  /** Shows a problem that the form found before it sent anything. */
  readonly refuse: (text: string, field: string) => void;
}

/**
 * Runs a dialog whose form sends a Server Action, and closes the dialog once the
 * action saves. `failed` says that the action got no answer. `fields` names the
 * fields that show their own problem, which comes back as `problem`. Any other
 * problem becomes a notification in the dialog. `run` and `start` work as they
 * do in `useAction`, and an outcome's `onSaved` and `onProblem` add to what the
 * dialog does.
 */
function useFormDialog(
  failed: string,
  {
    fields = NO_FIELDS,
    onOpen,
    ...options
  }: FormDialogOptions & Partial<Pick<FieldProblems, "fields">> = {},
): FormDialog {
  const [problem, showProblem] = useState<ShownProblem | undefined>();
  const notify = useNotification();
  const action = useAction(failed, { fields, onProblem: showProblem });
  const control = useDialogControl(action.busy, {
    ...options,
    onOpen: (): void => {
      showProblem(undefined);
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
  function refuse(text: string, field: string): void {
    action.clearNotice();
    if (fields.includes(field)) {
      showProblem({ kind: "problem", text, field });
    } else {
      notify(text, { error: true });
    }
  }
  return { ...control, sending: action.busy, problem, refuse, run: hasSaved, start };
}

/**
 * Runs a dialog whose form saves through something else, such as a passage's
 * changes. `save` sends them, and closes the dialog if they were saved. What
 * saves them also says what went wrong.
 */
function useSavingDialog(options: FormDialogOptions = {}): FormDialogControl & {
  readonly save: (send: () => Promise<boolean>) => Promise<boolean>;
} {
  const [isSaving, setIsSaving] = useState(false);
  const control = useDialogControl(isSaving, options);
  async function hasSaved(didSave: () => Promise<boolean>): Promise<boolean> {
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
