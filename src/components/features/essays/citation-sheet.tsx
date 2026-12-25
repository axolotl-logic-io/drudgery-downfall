"use client";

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
import { ESSAY_COPY as COPY } from "@/copy/features/essays/essay.ts";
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
            {COPY.citationPreview(defaultText)}
          </span>
        )}
        {defaultText === null && (
          <span className="text-sm font-semibold text-muted">
            {COPY.citationNeedsSync}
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
  const [search, setSearch] = useState("");
  const [showBuried, setShowBuried] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  // "Find a replacement" puts the picker in a sheet that is already open, where
  // the sheet's own first focus is over.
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
    return <Notice>{COPY.noCitationCollections}</Notice>;
  }
  const { groups, buried, buriedCount } = matchingReferences(
    collections,
    search,
  );
  let status: string | undefined;
  if (buriedCount > 0) {
    status =
      search.trim() === ""
        ? COPY.buriedReferences(buriedCount)
        : COPY.buriedMatches(buriedCount);
  } else if (groups.every(({ references }) => references.length === 0)) {
    status =
      search.trim() === "" ? COPY.noReferences : COPY.noMatchingReferences;
  }
  const showLabel: string =
    showBuried === true ? COPY.hideBuried : COPY.showBuried;
  return (
    <>
      <SearchField
        inputRef={searchRef}
        label={COPY.citationSearch}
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
      setProblem(COPY.citationLength);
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
        <p className="bg-field/70 text-muted">{COPY.noLongerInZotero}</p>
      )}
      <TextField
        ref={fieldRef}
        label={COPY.citationText}
        hint={COPY.defaultCitationText(citation.defaultText)}
        value={text}
        onChange={change}
        error={problem}
        maxLength={CITATION_TEXT_MAX}
      />
      <DialogActions>
        <DialogCancel>{COPY.cancel}</DialogCancel>
        <Button tone="danger" onClick={onRemove}>
          {COPY.remove}
        </Button>
        {citation.referenceId !== null && citation.href !== null && (
          <a
            href={citation.href}
            target="_blank"
            rel="noreferrer"
            {...buttonAppearance({ variant: "link" })}
          >
            {COPY.openInZotero}
          </a>
        )}
        {citation.referenceId === null && (
          <Button variant="link" onClick={onReplace}>
            {COPY.replaceCitation}
          </Button>
        )}
        <Button type="submit">{COPY.citationDone}</Button>
      </DialogActions>
    </form>
  );
}

// fieldRef is the field that takes the focus when the sheet opens, unless its
// content has taken it.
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
      closeLabel={COPY.close}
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
