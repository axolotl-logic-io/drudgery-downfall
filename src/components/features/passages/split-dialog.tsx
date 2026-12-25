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
import type { Refuse } from "@/components/features/passages/task-draft.ts";
import { SPLIT_PARTS } from "@/constants/features/passages/passages.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import { useOneSave } from "@/hooks/features/passages/use-one-save.ts";
import { useSplitParts } from "@/hooks/features/passages/use-split-parts.ts";

// Replaces a task with parts. It is open from the start, and the caller mounts
// a new one for each split so a cancelled draft is discarded.
function SplitDialog({
  kind,
  finalFocus,
  text,
  onSplit,
}: {
  // The kind of the passage that holds the task.
  readonly kind: PassageKind;
  readonly finalFocus: () => boolean | HTMLElement | null | undefined;
  readonly text: string;
  readonly onSplit: (
    texts: readonly string[],
    refuse: Refuse,
  ) => Promise<boolean>;
}): JSX.Element {
  const copy = PASSAGES_COPY.wordsOf(kind).split;
  const [open, setOpen] = useState(true);
  const { saving, sendOne } = useOneSave();
  const [problem, setProblem] = useState<string | undefined>();
  function clearProblem(): void {
    setProblem(undefined);
  }
  const { formRef, parts, change, paste, notAdded, add, remove, check } =
    useSplitParts({ onWrite: clearProblem });
  async function submit(event: SubmitEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (saving) {
      return;
    }
    const texts = check();
    if (texts === undefined) {
      return;
    }
    clearProblem();
    if (await sendOne(() => onSplit(texts, setProblem))) {
      setOpen(false);
    }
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
      title={copy.title}
      description={copy.description}
      closeLabel={PASSAGES_COPY.close}
      closeDisabled={saving}
      trigger={null}
      open={open}
      onOpenChange={setOpen}
      initialFocus={focusFirstPart}
      finalFocus={finalFocus}
    >
      <OriginalText label={copy.original} text={text} />
      <Stack
        as="form"
        ref={formRef}
        gap={4}
        onSubmit={submitSplit}
        noValidate={true}
      >
        <Stack as="fieldset" gap={2}>
          <SectionLabel as="legend">{copy.parts}</SectionLabel>
          <FieldHint>{copy.pasteHint}</FieldHint>
          <ol className="relative flex flex-col gap-2 before:pointer-events-none before:absolute before:inset-y-half-target before:start-half-target before:border-s before:border-dashed before:border-line">
            {parts.map((part, index) => (
              <SplitPart
                key={part.key}
                copy={copy}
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
              {copy.addPart}
            </Button>
          )}
        </Stack>
        {notAdded > 0 && <Alert>{copy.notAdded(notAdded)}</Alert>}
        {problem !== undefined && <Alert>{problem}</Alert>}
        <DialogActions>
          <DialogCancel disabled={saving}>{PASSAGES_COPY.cancel}</DialogCancel>
          <Button type="submit" busy={saving} icon="split">
            {copy.submit(parts.length)}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { SplitDialog };
