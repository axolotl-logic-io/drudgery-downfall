import type { JSX, SubmitEvent } from "react";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { useFormDialog, useSavingDialog } from "@/web/shared/use-form-dialog.ts";

interface Labels {
  readonly open: string;
  readonly close: string;
  readonly save: string;
}

type Frame = ReturnType<typeof useSavingDialog>["frame"];

function Dialog({
  labels,
  frame,
  problem,
  onSubmit,
}: {
  readonly labels: Labels;
  readonly frame: Frame;
  readonly problem: string | undefined;
  readonly onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
}): JSX.Element {
  return (
    <FormDialog
      {...frame}
      closeLabel={labels.close}
      title={labels.open}
      trigger={<Button>{labels.open}</Button>}
    >
      <form onSubmit={onSubmit}>
        <p>{problem}</p>
        <Button type="submit">{labels.save}</Button>
      </form>
    </FormDialog>
  );
}

function ActionDialog({
  labels,
  onOpen,
  send,
}: {
  readonly labels: Labels;
  readonly onOpen: () => void;
  readonly send: () => Promise<ActionResult>;
}): JSX.Element {
  const { frame, problem, submitted, start } = useFormDialog("No answer.", { onOpen });
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    if (submitted(event) !== undefined) {
      start(send);
    }
  }
  return <Dialog labels={labels} frame={frame} onSubmit={submit} problem={problem?.text} />;
}

function ChangeDialog({
  labels,
  onOpen,
  didSave,
}: {
  readonly labels: Labels;
  readonly onOpen: () => void;
  readonly didSave: (refuse: (text: string) => void) => Promise<boolean>;
}): JSX.Element {
  const { frame, problem, refuse, submitted, save } = useSavingDialog({ onOpen });
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    if (submitted(event) !== undefined) {
      reportAsyncEventFailure(save(() => didSave(refuse)));
    }
  }
  return <Dialog labels={labels} frame={frame} onSubmit={submit} problem={problem?.text} />;
}

export { ActionDialog, ChangeDialog };
