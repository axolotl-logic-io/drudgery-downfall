"use client";

import { useTranslations } from "next-intl";
import { type JSX, type SubmitEvent, useState } from "react";
import { reportAsyncEventFailure } from "@/client/base/async-event.ts";
import { Button } from "@/client/base/button.tsx";
import { DialogActions, DialogCancel } from "@/client/base/dialog-actions.tsx";
import { FieldHint } from "@/client/base/field-hint.tsx";
import { FormDialog } from "@/client/base/form-dialog.tsx";
import { Alert } from "@/client/base/form-message.tsx";
import { SectionLabel } from "@/client/base/section-label.tsx";
import { Stack } from "@/client/base/stack.tsx";
import { OriginalText } from "@/client/features/passages/original-text.tsx";
import { SplitPart } from "@/client/features/passages/split-part.tsx";
import type { Refuse } from "@/client/features/passages/task-draft.ts";
import { useOneSave } from "@/client/features/passages/use-one-save.ts";
import { useSplitParts } from "@/client/features/passages/use-split-parts.ts";
import { itemWords } from "@/client/shared/features/passages/item-words.ts";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import { SPLIT_PARTS } from "@/shared/constants/passages.ts";

function SplitDialog({
  kind,
  finalFocus,
  onClosed,
  text,
  onSplit,
}: {
  readonly kind: PassageKind;
  readonly finalFocus: () => boolean;
  readonly onClosed: () => void;
  readonly text: string;
  readonly onSplit: (
    texts: readonly string[],
    refuse: Refuse,
  ) => Promise<boolean>;
}): JSX.Element {
  const t = useTranslations();
  const words = itemWords(kind);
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
  return (
    <FormDialog
      title={t(`${words}.split.title`)}
      description={t(`${words}.split.description`)}
      closeLabel={t("passages.close")}
      closeDisabled={saving}
      open={open}
      onOpenChange={setOpen}
      onClosed={onClosed}
      initialFocus={(popup: HTMLDivElement): false => {
        popup.querySelector<HTMLElement>("[data-part]")?.focus();
        return false;
      }}
      finalFocus={finalFocus}
    >
      <OriginalText label={t(`${words}.split.original`)} text={text} />
      <Stack
        as="form"
        ref={formRef}
        gap={4}
        onSubmit={submitSplit}
        noValidate={true}
      >
        <Stack as="fieldset" gap={2}>
          <SectionLabel as="legend">{t(`${words}.split.parts`)}</SectionLabel>
          <FieldHint>{t(`${words}.split.pasteHint`)}</FieldHint>
          <ol className="relative flex flex-col gap-2 before:pointer-events-none before:absolute before:inset-y-half-target before:start-half-target before:border-s before:border-dashed before:border-line">
            {parts.map((part, index) => (
              <SplitPart
                key={part.key}
                words={words}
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
              {t(`${words}.split.addPart`)}
            </Button>
          )}
        </Stack>
        {notAdded > 0 && (
          <Alert>
            {t(`${words}.split.notAdded`, {
              count: notAdded,
              max: SPLIT_PARTS.max,
            })}
          </Alert>
        )}
        <DialogActions sticky={true}>
          {problem !== undefined && (
            <Alert className="basis-full">{problem}</Alert>
          )}
          <DialogCancel disabled={saving}>{t("passages.cancel")}</DialogCancel>
          <Button type="submit" busy={saving} icon="split">
            {t(`${words}.split.submit`, { count: parts.length })}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { SplitDialog };
