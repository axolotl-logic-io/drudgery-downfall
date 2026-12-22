"use client";

import {
  type ChangeEvent,
  type JSX,
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useTransition,
} from "react";
import { Button } from "@/components/ui/button.tsx";
import { TextArea } from "@/components/ui/field-control.tsx";
import { FieldHint } from "@/components/ui/field-hint.tsx";
import { Alert } from "@/components/ui/form-message.tsx";
import { Stack } from "@/components/ui/stack.tsx";
import type { NoteSaveResult } from "@/domain/notes/plain-note.ts";

const NOTE_ROWS = 3;

// A plain-text note's field, with Save note and Cancel.
function NoteEditor({
  onSave,
  copy,
  maxLength,
  initial,
  label,
  onDone,
  item,
}: {
  readonly onSave: (text: string) => Promise<NoteSaveResult>;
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
  readonly onDone: () => void;
  readonly item?: boolean;
}): JSX.Element {
  const hintId = useId();
  const problemId = useId();
  const [text, setText] = useState(initial);
  const [problem, setProblem] = useState<string | undefined>();
  const [saving, startSaving] = useTransition();
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  // The field opens because someone asked to write in it, from the Add or
  // Edit button that is now gone.
  useEffect(() => {
    fieldRef.current?.focus();
  }, []);
  const change = useCallback(
    (event: ChangeEvent<HTMLTextAreaElement>): void => {
      setText(event.target.value);
      setProblem(undefined);
    },
    [],
  );
  const save = useCallback((): void => {
    setProblem(undefined);
    startSaving(async () => {
      try {
        const result = await onSave(text);
        if (result.ok) {
          onDone();
        } else {
          setProblem(result.message ?? copy.failed);
        }
      } catch {
        setProblem(copy.failed);
      }
    });
  }, [copy.failed, onDone, onSave, text]);
  const cancelOnEscape = useCallback(
    (event: KeyboardEvent<HTMLTextAreaElement>): void => {
      if (event.key === "Escape" && !saving) {
        event.preventDefault();
        event.stopPropagation();
        onDone();
      }
    },
    [onDone, saving],
  );
  let description = hintId;
  if (problem !== undefined) {
    description = `${hintId} ${problemId}`;
  }
  let saveLabel: string = copy.save;
  if (saving) {
    saveLabel = copy.saving;
  }
  let writing: "note" | "large-note" = "note";
  let height = "min-h-20";
  if (item === true) {
    writing = "large-note";
    height =
      "min-h-24 max-h-[50vh] supports-[field-sizing:content]:field-sizing-content";
  }
  return (
    <Stack gap={2}>
      <TextArea
        className={height}
        writing={writing}
        data-note-field=""
        aria-label={label}
        aria-describedby={description}
        aria-invalid={problem !== undefined}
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
          disabled={saving || text.trim() === ""}
        >
          {saveLabel}
        </Button>
        <Button variant="link" onClick={onDone} disabled={saving}>
          {copy.cancel}
        </Button>
      </div>
      {problem !== undefined && (
        <Alert id={problemId} variant="inline">
          {problem}
        </Alert>
      )}
    </Stack>
  );
}

export { NoteEditor };
