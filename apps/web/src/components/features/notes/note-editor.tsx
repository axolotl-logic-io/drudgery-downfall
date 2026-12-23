"use client";

import {
  type ChangeEvent,
  type JSX,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { TextArea } from "@/components/base/field-control.tsx";
import { FieldHint } from "@/components/base/field-hint.tsx";
import { Alert } from "@/components/base/form-message.tsx";
import { Stack } from "@/components/base/stack.tsx";
import type { ActionResult } from "@/domain/shared/action-result.ts";
import { useFieldIds } from "@/hooks/shared/use-field-ids.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

const NOTE_ROWS = 3;

// A plain-text note's field, with Save note and Cancel.
function NoteEditor({
  onSave,
  copy,
  maxLength,
  initial,
  label,
  onClose,
}: {
  readonly onSave: (text: string) => Promise<ActionResult>;
  readonly copy: {
    readonly hint: string;
    readonly save: string;
    readonly saving: string;
    readonly cancel: string;
    readonly failed: string;
  };
  readonly maxLength?: number | undefined;
  readonly initial: string;
  readonly label: string;
  readonly onClose: () => void;
}): JSX.Element {
  const [text, setText] = useState(initial);
  const [problem, setProblem] = useState<string | undefined>();
  const { busy: saving, request } = useRequest(copy.failed, setProblem);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  // The field opens because someone asked to write in it, from the Add or
  // Edit button that is now gone.
  useEffect(() => {
    fieldRef.current?.focus();
  }, []);
  function change(event: ChangeEvent<HTMLTextAreaElement>): void {
    setText(event.target.value);
    setProblem(undefined);
  }
  function save(): void {
    reportAsyncEventFailure(
      request(async () => {
        const result = await onSave(text);
        if (result.kind === "saved") {
          onClose();
        }
        return result;
      }),
    );
  }
  function cancelOnEscape(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === "Escape" && !saving) {
      event.preventDefault();
      event.stopPropagation();
      onClose();
    }
  }
  const { hintId, errorId, wiring } = useFieldIds({
    hint: copy.hint,
    error: problem,
  });
  const saveLabel: string = saving ? copy.saving : copy.save;
  return (
    <Stack gap={2}>
      <TextArea
        className="min-h-20"
        variant="italic"
        data-note-field=""
        aria-label={label}
        {...wiring}
        maxLength={maxLength}
        onKeyDown={cancelOnEscape}
        rows={NOTE_ROWS}
        value={text}
        onChange={change}
        disabled={saving}
        ref={fieldRef}
      />
      <FieldHint id={hintId}>{copy.hint}</FieldHint>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          variant="secondary"
          onClick={save}
          busy={saving}
          disabled={text.trim() === ""}
        >
          {saveLabel}
        </Button>
        <Button variant="link" onClick={onClose} disabled={saving}>
          {copy.cancel}
        </Button>
      </div>
      {problem !== undefined && (
        <Alert id={errorId} variant="inline">
          {problem}
        </Alert>
      )}
    </Stack>
  );
}

export { NoteEditor };
