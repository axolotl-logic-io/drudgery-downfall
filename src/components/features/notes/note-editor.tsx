"use client";

import { useTranslations } from "next-intl";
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
import { Heading } from "@/components/base/typography.tsx";
import { NOTE_MAX } from "@/constants/features/notes/notes.ts";
import type { NoteAnswer } from "@/domain/features/essays/essay-note.ts";
import { useFieldIds } from "@/hooks/shared/use-field-ids.ts";
import { useNextFocus } from "@/hooks/shared/use-next-focus.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

const NOTE_ROWS = 3;

function NoteEditor({
  onSave,
  initial,
  onClose,
}: {
  readonly onSave: (text: string, newer?: string) => Promise<NoteAnswer>;
  readonly initial: string;
  readonly onClose: () => void;
}): JSX.Element {
  const t = useTranslations();
  const [text, setText] = useState(initial);
  const [problem, setProblem] = useState<string | undefined>();
  const [newer, setNewer] = useState<string | undefined>();
  const { busy: saving, request } = useRequest(
    t("essay.notes.failed"),
    setProblem,
  );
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
    reportAsyncEventFailure(
      request(async () => {
        const result = await onSave(text, newer);
        if (result.kind === "saved") {
          onClose();
        } else if (result.latest !== undefined) {
          setNewer(result.latest);
          focusNext(() => fieldRef.current);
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
    hint: t("essay.notes.hint"),
    error: problem,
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
        <Button
          variant="secondary"
          onClick={save}
          busy={saving}
          disabled={text.trim() === ""}
        >
          {saveLabel}
        </Button>
        <Button variant="link" onClick={onClose} disabled={saving}>
          {t("essay.notes.cancel")}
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
