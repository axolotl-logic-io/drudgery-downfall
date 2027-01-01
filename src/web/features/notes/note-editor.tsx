"use client";

import { useTranslations } from "next-intl";
import { type ChangeEvent, type JSX, type KeyboardEvent, useEffect, useRef, useState } from "react";
import type { NoteAnswer } from "@/domain/features/essays/essay-note.ts";
import type { ShownProblem } from "@/domain/shared/action-result.ts";
import { NOTE_MAX } from "@/shared/constants/notes.ts";
import { Button } from "@/web/base/button.tsx";
import { TextArea } from "@/web/base/field-control.tsx";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { Heading } from "@/web/base/typography.tsx";
import { useFieldIds } from "@/web/base/use-field-ids.ts";
import { useAction } from "@/web/shared/use-action.ts";
import { useNextFocus } from "@/web/shared/use-next-focus.ts";

const NOTE_ROWS = 3;
const NOTE_FIELD = ["note"];

function NoteEditor({
  onSave,
  initial,
  saved,
  onClose,
}: {
  readonly onSave: (text: string, newer?: string) => Promise<NoteAnswer>;
  readonly initial: string;
  /** Says that the note was saved. */
  readonly saved: string;
  readonly onClose: () => void;
}): JSX.Element {
  const t = useTranslations();
  const [text, setText] = useState(initial);
  const [problem, setProblem] = useState<ShownProblem | undefined>();
  const [newer, setNewer] = useState<string | undefined>();
  const { busy: saving, start } = useAction(t("essay.notes.failed"), {
    fields: NOTE_FIELD,
    onProblem: setProblem,
  });
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const focusNext = useNextFocus(!saving);
  useEffect(() => {
    fieldRef.current?.focus();
  }, []);
  function change(event: ChangeEvent<HTMLTextAreaElement>): void {
    setText(event.target.value);
    setProblem(undefined);
  }
  function save(): void {
    start(
      async () => {
        const result = await onSave(text, newer);
        if (result.kind === "problem" && result.latest !== undefined) {
          setNewer(result.latest);
          focusNext(() => fieldRef.current);
          return { ...result, field: "note" };
        }
        return result;
      },
      { onSaved: onClose, notice: saved },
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
    hint: t("essay.notes.hint"),
    error: problem?.text,
  });
  let saveLabel: string = t("essay.notes.save");
  if (saving) {
    saveLabel = t("essay.notes.saving");
  } else if (newer !== undefined) {
    saveLabel = t("essay.saveAnyway");
  }
  return (
    <Stack gap={2}>
      <TextArea
        className="min-h-20"
        variant="italic"
        aria-label={t("essay.notes.field")}
        {...wiring}
        maxLength={NOTE_MAX}
        onKeyDown={cancelOnEscape}
        rows={NOTE_ROWS}
        value={text}
        onChange={change}
        readOnly={saving}
        ref={fieldRef}
      />
      <FieldHint id={hintId}>{t("essay.notes.hint")}</FieldHint>
      {newer !== undefined && (
        <div className="grid min-w-0 gap-1 rounded-control border border-line bg-background p-3 wrap-anywhere">
          <Heading as="h3" size="group">
            {t("essay.savedText")}
          </Heading>
          <p className="font-heading text-sm whitespace-pre-wrap">{newer}</p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={save} busy={saving} disabled={text.trim() === ""}>
          {saveLabel}
        </Button>
        <Button variant="link" onClick={onClose} disabled={saving}>
          {t("essay.notes.cancel")}
        </Button>
      </div>
      {problem !== undefined && (
        <Alert id={errorId} variant="inline">
          {problem.text}
        </Alert>
      )}
    </Stack>
  );
}

export { NoteEditor };
