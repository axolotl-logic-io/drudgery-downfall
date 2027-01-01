"use client";

import { useTranslations } from "next-intl";
import {
  type ChangeEvent,
  type JSX,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
  useState,
} from "react";
import { CITATION_TEXT, type Citation } from "@/domain/features/essays/citation.ts";
import { CITATION_TEXT_MAX } from "@/shared/constants/essays.ts";
import { Button } from "@/web/base/button.tsx";
import { DialogActions, DialogCancel } from "@/web/base/dialog-actions.tsx";
import { TextField } from "@/web/base/field.tsx";
import { FormDialog } from "@/web/base/form-dialog.tsx";
import { WorksCitedText } from "@/web/features/essays/works-cited-text.tsx";

function CitationDetails({
  fieldRef,
  citation,
  onSave,
  onRemove,
}: {
  readonly fieldRef: RefObject<HTMLInputElement | null>;
  readonly citation: Citation;
  readonly onSave: (ownText: string | null) => void;
  readonly onRemove: () => void;
}): JSX.Element {
  const t = useTranslations();
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const text = draft ?? citation.text;
  const [problem, setProblem] = useState<string | undefined>(undefined);
  function submit(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (draft === undefined) {
      onSave(citation.ownText);
      return;
    }
    if (draft.trim() === "") {
      onSave(null);
      return;
    }
    const own = CITATION_TEXT.safeParse(draft).data;
    if (own === undefined) {
      setProblem(t("essay.citationLength", { max: CITATION_TEXT_MAX }));
    } else {
      onSave(own);
    }
  }
  function change(event: ChangeEvent<HTMLInputElement>): void {
    setProblem(undefined);
    setDraft(event.currentTarget.value);
  }
  return (
    <form className="grid min-w-0 gap-3 wrap-anywhere" onSubmit={submit}>
      <p>
        <WorksCitedText entry={citation.entry} />
      </p>
      <TextField
        ref={fieldRef}
        label={t("essay.citationText")}
        hint={t("essay.defaultCitationText", { text: citation.defaultText })}
        value={text}
        onChange={change}
        error={problem}
        maxLength={CITATION_TEXT_MAX}
      />
      <DialogActions>
        <DialogCancel>{t("essay.cancel")}</DialogCancel>
        <Button tone="danger" onClick={onRemove}>
          {t("essay.remove")}
        </Button>
        <Button type="submit">{t("essay.citationDone")}</Button>
      </DialogActions>
    </form>
  );
}

function CitationSheet({
  children,
  title,
  fieldRef,
  onClose,
  finalFocus,
}: {
  readonly children: ReactNode;
  readonly title: string;
  readonly fieldRef: RefObject<HTMLInputElement | null>;
  readonly onClose: () => void;
  readonly finalFocus: () => boolean | undefined;
}): JSX.Element {
  const t = useTranslations();
  function firstField(): HTMLInputElement | null {
    return fieldRef.current;
  }
  return (
    <FormDialog
      sheet={true}
      title={title}
      closeLabel={t("essay.close")}
      open={true}
      onClose={onClose}
      finalFocus={finalFocus}
      initialFocus={firstField}
    >
      {children}
    </FormDialog>
  );
}

export { CitationDetails, CitationSheet };
