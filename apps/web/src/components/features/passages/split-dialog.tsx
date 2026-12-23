"use client";

import { type JSX, type SubmitEvent, useCallback, useState } from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { SectionLabel } from "@/components/base/section-label.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { OriginalText } from "@/components/features/passages/original-text.tsx";
import { SplitPart } from "@/components/features/passages/split-part.tsx";
import { TASK_EDITOR } from "@/components/features/passages/task-editor.ts";
import { SPLIT_PARTS } from "@/constants/features/passages/passages.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { useOneSave } from "@/hooks/features/passages/use-one-save.ts";
import { useSplitParts } from "@/hooks/features/passages/use-split-parts.ts";

const COPY: typeof PASSAGES_COPY.split = PASSAGES_COPY.split;

// Replaces a task with parts. The caller mounts a new dialog for each
// split so a cancelled draft is discarded.
function SplitDialog({
  open,
  onOpenChange,
  finalFocus,
  text,
  onSplit,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly finalFocus: () => boolean | HTMLElement | null | undefined;
  readonly text: string;
  readonly onSplit: (texts: readonly string[]) => Promise<boolean>;
}): JSX.Element {
  const { saving, sendOne } = useOneSave();
  const [failed, setFailed] = useState(false);
  function clearFailed(): void {
    setFailed(false);
  }
  const { formRef, parts, change, paste, add, remove, check } = useSplitParts({
    maxParts: SPLIT_PARTS.max,
    validate: TASK_EDITOR.validate,
    onWrite: clearFailed,
  });
  async function submit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (saving) {
      return;
    }
    const texts = check();
    if (texts === undefined) {
      return;
    }
    setFailed(false);
    const wasSaved = await sendOne(() => onSplit(texts).catch(() => false));
    if (wasSaved === true) {
      onOpenChange(false);
    }
    setFailed(wasSaved === false);
  }
  function submitSplit(event: SubmitEvent<HTMLFormElement>): void {
    reportAsyncEventFailure(submit(event));
  }
  // The first part takes focus, ready to write in.
  const focusFirstPart = useCallback((popup: HTMLDivElement): boolean => {
    popup.querySelector<HTMLElement>("[data-part]")?.focus();
    return false;
  }, []);
  return (
    <FormDialog
      title={COPY.title}
      description={COPY.description}
      closeLabel={COPY.close}
      closeDisabled={saving}
      trigger={null}
      open={open}
      onOpenChange={onOpenChange}
      initialFocus={focusFirstPart}
      finalFocus={finalFocus}
    >
      <OriginalText label={COPY.original} text={text} />
      <Stack
        as="form"
        ref={formRef}
        gap={4}
        onSubmit={submitSplit}
        noValidate={true}
      >
        <Stack as="fieldset" gap={2}>
          <SectionLabel as="legend">{COPY.parts}</SectionLabel>
          <FieldHint>{COPY.pasteHint}</FieldHint>
          <ol className="relative flex flex-col gap-2 before:pointer-events-none before:absolute before:inset-y-half-target before:start-half-target before:border-s before:border-dashed before:border-line">
            {parts.map((part, index) => (
              <SplitPart
                key={part.key}
                part={part}
                number={index + 1}
                removable={parts.length > SPLIT_PARTS.min}
                disabled={saving}
                onChange={change}
                onPaste={paste}
                onRemove={remove}
              />
            ))}
          </ol>
          {parts.length < SPLIT_PARTS.max && (
            <Button
              variant="link"
              icon="plus"
              className="ms-split-add self-start"
              onClick={add}
              disabled={saving}
            >
              {COPY.addPart}
            </Button>
          )}
        </Stack>
        {failed === true && <Alert>{COPY.failed}</Alert>}
        <DialogActions>
          <DialogCancel disabled={saving}>{COPY.cancel}</DialogCancel>
          <Button type="submit" busy={saving} icon="split">
            {COPY.submit(parts.length)}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { SplitDialog };
