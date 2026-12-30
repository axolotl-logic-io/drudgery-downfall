"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, type SubmitEvent, useRef, useState } from "react";
import type { ActionResult, ShownProblem } from "@/domain/shared/action-result.ts";
import { FEEDBACK_MAX } from "@/shared/constants/feedback.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions } from "@/web/base/dialog-actions.tsx";
import { TextArea } from "@/web/base/field-control.tsx";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { useFieldIds } from "@/web/base/use-field-ids.ts";
import { useAction } from "@/web/shared/use-action.ts";

const FEEDBACK_ROWS = 6;

function FeedbackDialog({
  sendAction,
}: {
  readonly sendAction: (feedback: string) => Promise<ActionResult>;
}): JSX.Element {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [missing, setMissing] = useState(false);
  const [problem, setProblem] = useState<ShownProblem | undefined>();
  const { busy, start } = useAction(t("feedback.failed"), { onProblem: setProblem });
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
    start(() => sendAction(feedback), {
      onSaved: () => {
        changeOpen(false);
        setText("");
      },
      notice: t("feedback.sent"),
    });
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
        {problem !== undefined && <Alert>{problem.text}</Alert>}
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
