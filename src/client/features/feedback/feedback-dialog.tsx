"use client";

import { useTranslations } from "next-intl";
import {
  type ChangeEvent,
  type JSX,
  type SubmitEvent,
  useRef,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/client/base/async-event.ts";
import { Button } from "@/client/base/button.tsx";
import { DialogActions } from "@/client/base/dialog-actions.tsx";
import { TextArea } from "@/client/base/field-control.tsx";
import { FieldHint } from "@/client/base/field-hint.tsx";
import { FormDialog } from "@/client/base/form-dialog.tsx";
import { Alert } from "@/client/base/form-message.tsx";
import { useFieldIds } from "@/client/shared/use-field-ids.ts";
import { useNotification } from "@/client/shared/use-notification.ts";
import { useRequest } from "@/client/shared/use-request.ts";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { FEEDBACK_MAX } from "@/shared/constants/feedback.ts";

const FEEDBACK_ROWS = 6;

function FeedbackDialog({
  sendAction,
}: {
  readonly sendAction: (feedback: string) => Promise<ActionResult>;
}): JSX.Element {
  const t = useTranslations();
  const notify = useNotification();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [missing, setMissing] = useState(false);
  const [problem, setProblem] = useState<string | undefined>();
  const { busy, request } = useRequest(t("feedback.failed"), setProblem);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const count = t("forms.characterCount", {
    current: text.length,
    max: FEEDBACK_MAX,
  });
  const error = missing === true ? t("feedback.missing") : undefined;
  const { hintId, errorId, wiring } = useFieldIds({ hint: count, error });

  function changeOpen(shouldOpen: boolean): void {
    setOpen(shouldOpen);
    setMissing(false);
    setProblem(undefined);
  }
  function write(event: ChangeEvent<HTMLTextAreaElement>): void {
    setText(event.target.value);
    setMissing(false);
  }
  async function send(feedback: string): Promise<void> {
    if (await request(() => sendAction(feedback))) {
      changeOpen(false);
      setText("");
      notify(t("feedback.sent"));
    }
  }
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) {
      return;
    }
    const feedback = text.trim();
    if (feedback === "") {
      setMissing(true);
      fieldRef.current?.focus();
      return;
    }
    reportAsyncEventFailure(send(feedback));
  }

  return (
    <FormDialog
      title={t("feedback.heading")}
      description={t("feedback.intro")}
      closeLabel={t("feedback.close")}
      closeDisabled={busy}
      open={open}
      onOpenChange={changeOpen}
      initialFocus={(): HTMLElement | null => fieldRef.current}
      trigger={<Button variant="panel-item">{t("feedback.panelItem")}</Button>}
    >
      <form className="grid min-w-0 gap-3" noValidate={true} onSubmit={submit}>
        <div className="grid min-w-0 gap-1">
          <label className="sr-only" htmlFor={wiring.id}>
            {t("feedback.field")}
          </label>
          <TextArea
            {...wiring}
            maxLength={FEEDBACK_MAX}
            name="feedback"
            rows={FEEDBACK_ROWS}
            value={text}
            onChange={write}
            readOnly={busy}
            required={true}
            ref={fieldRef}
          />
          <FieldHint className="text-end tabular-nums" id={hintId}>
            {count}
          </FieldHint>
          {error !== undefined && (
            <Alert id={errorId} variant="inline">
              {error}
            </Alert>
          )}
        </div>
        {problem !== undefined && <Alert>{problem}</Alert>}
        <DialogActions>
          <Button busy={busy} type="submit">
            {t(busy ? "feedback.sending" : "feedback.send")}
          </Button>
        </DialogActions>
      </form>
    </FormDialog>
  );
}

export { FeedbackDialog };
