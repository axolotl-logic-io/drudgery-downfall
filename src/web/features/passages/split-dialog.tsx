"use client";

import { useTranslations } from "next-intl";
import type { JSX, SubmitEvent } from "react";
import type { PassageKind } from "@/domain/features/passages/passage.ts";
import { SPLIT_PARTS } from "@/shared/constants/passages.ts";
import { reportAsyncEventFailure } from "@/web/base/async-event.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { FieldHint } from "@/web/base/field-hint.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { Alert } from "@/web/base/form-message.tsx";
import { SectionLabel } from "@/web/base/section-label.tsx";
import { Stack } from "@/web/base/stack.tsx";
import { OriginalText } from "@/web/features/passages/original-text.tsx";
import { SplitPart } from "@/web/features/passages/split-part.tsx";
import type { Refuse } from "@/web/features/passages/task-draft.ts";
import { useSplitParts } from "@/web/features/passages/use-split-parts.ts";
import { itemWords } from "@/web/shared/features/passages/item-words.ts";
import { useSavingDialog } from "@/web/shared/use-form-dialog.ts";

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
  readonly onSplit: (texts: readonly string[], refuse: Refuse) => Promise<boolean>;
}): JSX.Element {
  const t = useTranslations();
  const words = itemWords(kind);
  const { frame, busy, problem, refuse, clearProblem, submitted, save } = useSavingDialog({
    initiallyOpen: true,
  });
  const { formRef, parts, change, paste, notAdded, add, remove, check } = useSplitParts({
    onWrite: clearProblem,
  });
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    if (submitted(event) === undefined) {
      return;
    }
    const texts = check();
    if (texts !== undefined) {
      reportAsyncEventFailure(save(() => onSplit(texts, refuse)));
    }
  }
  return (
    <FormDialog
      title={t(`${words}.split.title`)}
      description={t(`${words}.split.description`)}
      closeLabel={t("passages.close")}
      {...frame}
      onClosed={onClosed}
      initialFocus={(popup: HTMLDivElement): false => {
        popup.querySelector<HTMLElement>("[data-part]")?.focus();
        return false;
      }}
      finalFocus={finalFocus}
    >
      <OriginalText label={t(`${words}.split.original`)} text={text} />
      <Stack as="form" ref={formRef} gap={4} onSubmit={submit} noValidate={true}>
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
                disabled={busy}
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
              disabled={busy}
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
          {problem !== undefined && <Alert className="basis-full">{problem.text}</Alert>}
          <DialogCancel disabled={busy}>{t("passages.cancel")}</DialogCancel>
          <Button type="submit" busy={busy} icon="split">
            {t(`${words}.split.submit`, { count: parts.length })}
          </Button>
        </DialogActions>
      </Stack>
    </FormDialog>
  );
}

export { SplitDialog };
