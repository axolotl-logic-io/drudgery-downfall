"use client";

import { useTranslations } from "next-intl";
import {
  type ChangeEvent,
  type JSX,
  type ReactNode,
  type RefObject,
  type SubmitEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/base/button.tsx";
import { buttonAppearance } from "@/components/base/button-appearance.ts";
import {
  DialogActions,
  DialogCancel,
} from "@/components/base/dialog-actions.tsx";
import { TextField } from "@/components/base/field.tsx";
import { FormDialog } from "@/components/base/form-dialog.tsx";
import { FormStatus, Notice } from "@/components/base/form-message.tsx";
import { SearchField } from "@/components/base/search-field.tsx";
import { Stack } from "@/components/base/stack.tsx";
import { Heading } from "@/components/base/typography.tsx";
import { matchingReferences } from "@/components/features/essays/citation.ts";
import { WorksCitedText } from "@/components/features/zotero/works-cited-text.tsx";
import { CITATION_TEXT_MAX } from "@/constants/features/essays/essays.ts";
import {
  CITATION_TEXT,
  type Citation,
  type CitationCollection,
  type CitationReference,
} from "@/domain/features/essays/citation.ts";

function ReferenceChoice({
  reference,
  onChoose,
}: {
  readonly reference: CitationReference;
  readonly onChoose: (reference: CitationReference) => void;
}): JSX.Element {
  const t = useTranslations();
  function select(): void {
    onChoose(reference);
  }
  const { entry, defaultText } = reference;
  return (
    <Button variant="item" disabled={defaultText === null} onClick={select}>
      <Stack as="span" gap={1}>
        <WorksCitedText entry={entry} />
        {defaultText !== null && (
          <span className="text-sm font-semibold text-muted">
            {t("essay.citationPreview", { text: defaultText })}
          </span>
        )}
        {defaultText === null && (
          <span className="text-sm font-semibold text-muted">
            {t("essay.citationNeedsSync")}
          </span>
        )}
      </Stack>
    </Button>
  );
}

function CitationGroups({
  groups,
  onChoose,
}: {
  readonly groups: readonly CitationCollection[];
  readonly onChoose: (reference: CitationReference) => void;
}): JSX.Element {
  return (
    <div>
      {groups
        .filter(({ references }) => references.length > 0)
        .map(({ id, name, references }) => (
          <section className="grid" key={id}>
            <Heading as="h3" size="group" className="mt-2 mb-1">
              {name}
            </Heading>
            {references.map((reference) => (
              <ReferenceChoice
                key={reference.id}
                reference={reference}
                onChoose={onChoose}
              />
            ))}
          </section>
        ))}
    </div>
  );
}

function CitationPicker({
  collections,
  onChoose,
}: {
  readonly collections: readonly CitationCollection[];
  readonly onChoose: (reference: CitationReference) => void;
}): JSX.Element {
  const t = useTranslations();
  const [search, setSearch] = useState("");
  const [showBuried, setShowBuried] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    searchRef.current?.focus();
  }, []);
  function change(value: string): void {
    setSearch(value);
    setShowBuried(false);
  }
  function toggleBuried(): void {
    setShowBuried((shown) => !shown);
  }
  if (collections.length === 0) {
    return (
      <Notice>
        {t("essay.noCitationCollections", {
          kind: t("passages.kinds.zotero-collection"),
          button: t("grimoireOverview.allPassages.newPassage"),
        })}
      </Notice>
    );
  }
  const { groups, buried, buriedCount } = matchingReferences(
    collections,
    search,
  );
  let status: string | undefined;
  if (buriedCount > 0) {
    status =
      search.trim() === ""
        ? t("essay.buriedReferences", { count: buriedCount })
        : t("essay.buriedMatches", { count: buriedCount });
  } else if (groups.every(({ references }) => references.length === 0)) {
    status =
      search.trim() === ""
        ? t("essay.noReferences", {
            kind: t("passages.kinds.zotero-collection"),
            button: t("zotero.list.sync"),
          })
        : t("essay.noMatchingReferences");
  }
  const showLabel: string =
    showBuried === true ? t("essay.hideBuried") : t("essay.showBuried");
  return (
    <>
      <SearchField
        inputRef={searchRef}
        label={t("essay.citationSearch")}
        value={search}
        onValueChange={change}
      />
      <CitationGroups groups={groups} onChoose={onChoose} />
      <FormStatus
        icon="search"
        actions={
          buriedCount > 0 && (
            <Button
              variant="secondary"
              aria-expanded={showBuried}
              onClick={toggleBuried}
            >
              {showLabel}
            </Button>
          )
        }
      >
        {status}
      </FormStatus>
      {showBuried === true && (
        <CitationGroups groups={buried} onChoose={onChoose} />
      )}
    </>
  );
}

function CitationDetails({
  fieldRef,
  citation,
  onSave,
  onRemove,
  onReplace,
}: {
  readonly fieldRef: RefObject<HTMLInputElement | null>;
  readonly citation: Citation;
  readonly onSave: (ownText: string | null) => void;
  readonly onRemove: () => void;
  readonly onReplace: () => void;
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
        <WorksCitedText entry={citation.entry} hanging={false} />
      </p>
      {citation.referenceId === null && (
        <p className="bg-field/70 text-muted">{t("essay.noLongerInZotero")}</p>
      )}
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
        {citation.referenceId !== null && citation.href !== null && (
          <a
            href={citation.href}
            target="_blank"
            rel="noreferrer"
            {...buttonAppearance({ variant: "link" })}
          >
            {t("essay.openInZotero")}
          </a>
        )}
        {citation.referenceId === null && (
          <Button variant="link" onClick={onReplace}>
            {t("essay.replaceCitation")}
          </Button>
        )}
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
  function onOpenChange(shouldOpen: boolean): void {
    if (!shouldOpen) {
      onClose();
    }
  }
  return (
    <FormDialog
      sheet={true}
      title={title}
      closeLabel={t("essay.close")}
      open={true}
      onOpenChange={onOpenChange}
      finalFocus={finalFocus}
      initialFocus={firstField}
    >
      {children}
    </FormDialog>
  );
}

export { CitationDetails, CitationPicker, CitationSheet };
