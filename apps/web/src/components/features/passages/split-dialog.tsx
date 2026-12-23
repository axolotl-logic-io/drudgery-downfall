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
import type {
  EditorOptions,
  SplitOptions,
} from "@/components/features/passages/editable-list-contract.ts";
import { OriginalText } from "@/components/features/passages/original-text.tsx";
import { SplitPart } from "@/components/features/passages/split-part.tsx";
import {
  FEWEST_PARTS,
  useSplitParts,
} from "@/hooks/features/passages/use-split-parts.ts";

// What the open dialog needs to know about the list item and its list.
interface SplitSubject {
  readonly text: string;
  readonly editor: EditorOptions;
  readonly split: SplitOptions;
}

// Replaces a list item with parts. The caller mounts a new dialog for each
// split so a cancelled draft is discarded.
function SplitDialog({
  open,
  onOpenChange,
  onCloseAutoFocus,
  text,
  editor,
  split,
}: SplitSubject & {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onCloseAutoFocus: () => boolean | HTMLElement | null | undefined;
}): JSX.Element {
  const [saving, setSaving] = useState(false);
  const { copy, maxParts, onSplit } = split;
  const [failed, setFailed] = useState(false);
  const clearFailed = useCallback((): void => {
    setFailed(false);
  }, []);
  const { formRef, parts, change, paste, add, remove, check } = useSplitParts({
    maxParts,
    validate: editor.validate,
    onWrite: clearFailed,
  });
  const submit = useCallback(
    async (event: SubmitEvent<HTMLFormElement>): Promise<void> => {
      event.preventDefault();
      if (saving === true) {
        return;
      }
      const texts = check();
      if (texts === undefined) {
        return;
      }
      setSaving(true);
      setFailed(false);
      let wasSaved: boolean;
      try {
        wasSaved = await onSplit(texts);
      } catch {
        wasSaved = false;
      }
      setSaving(false);
      if (wasSaved) {
        onOpenChange(false);
        return;
      }
      setFailed(true);
    },
    [check, onOpenChange, onSplit, saving],
  );
  const submitSplit = useCallback(
    (event: SubmitEvent<HTMLFormElement>): void => {
      reportAsyncEventFailure(submit(event));
    },
    [submit],
  );
  // The first part takes focus, ready to write in.
  const focusFirstPart = useCallback((popup: HTMLDivElement): boolean => {
    popup.querySelector<HTMLElement>("[data-part]")?.focus();
    return false;
  }, []);
  return (
    <FormDialog
      title={copy.title}
      description={copy.description}
      closeLabel={copy.close}
      closeDisabled={saving}
      trigger={null}
      open={open}
      onOpenChange={onOpenChange}
      onOpenAutoFocus={focusFirstPart}
      onCloseAutoFocus={onCloseAutoFocus}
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
                part={part}
                number={index + 1}
                editor={editor}
                copy={copy}
                removable={parts.length > FEWEST_PARTS}
                disabled={saving}
                onChange={change}
                onPaste={paste}
                onRemove={remove}
              />
            ))}
          </ol>
          {parts.length < maxParts && (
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
        {failed === true && <Alert>{copy.failed}</Alert>}
        <DialogActions>
          <DialogCancel disabled={saving}>{copy.cancel}</DialogCancel>
          <Button type="submit" busy={saving} disabled={saving} icon="split">
            {copy.submit(parts.length)}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { SplitDialog };
