"use client";

import {
  type JSX,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { changeZoteroReferenceAction } from "@/actions/features/zotero/zotero-actions.ts";
import { reportAsyncEventFailure } from "@/components/base/async-event.ts";
import { Button } from "@/components/base/button.tsx";
import { FormStatus } from "@/components/base/form-message.tsx";
import { ReorderableList } from "@/components/base/reorderable-list.tsx";
import {
  PassageEmpty,
  PassageSection,
} from "@/components/features/passages/passage-heading.tsx";
import { REFERENCE_LIST } from "@/components/features/zotero/reference-classes.ts";
import { ReferenceRow } from "@/components/features/zotero/reference-row.tsx";
import {
  referencesInView,
  splitReferences,
} from "@/components/features/zotero/reference-view.ts";
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ReferenceChange } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";

const COPY: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;
const FILTERS_COPY: typeof ZOTERO_COPY.filters = ZOTERO_COPY.filters;

// How many references the filter hides from the search's, with a way to
// clear it. Its status region stays mounted while nothing is hidden.
function FilterStatus({
  hidden,
  of,
  onClear,
}: {
  readonly hidden: number;
  readonly of: number;
  readonly onClear: () => void;
}): JSX.Element {
  const text: string | undefined =
    hidden > 0 ? FILTERS_COPY.hidden(hidden, of) : undefined;
  return (
    <FormStatus
      icon="search"
      actions={
        hidden > 0 && (
          <Button variant="secondary" onClick={onClear}>
            {FILTERS_COPY.clear}
          </Button>
        )
      }
    >
      {text}
    </FormStatus>
  );
}

// A Zotero List passage's references in the passage's order, narrowed by the
// search and the filter, with the buried ones under Buried. Everyone in the
// grimoire may reorder the others while nothing narrows them, bury and unbury
// them, and mark them when the passage is checkable. All of that stays in
// Drudgery's Downfall.
function ZoteroReferences({
  grimoireId,
  passageId,
  label,
  references,
  showChange,
  checkable,
  search,
  hideChecked,
  onClearFilter,
}: {
  readonly grimoireId: GrimoireId;
  readonly passageId: PassageId;
  readonly label: string;
  readonly references: readonly ZoteroReference[];
  readonly showChange: (change: ReferenceChange) => void;
  readonly checkable: boolean;
  readonly search: string;
  readonly hideChecked: boolean;
  readonly onClearFilter: () => void;
}): JSX.Element {
  const { request } = useRequest(PASSAGES_COPY.saveFailed);
  const [requestedFocus, setRequestedFocus] = useState<
    | {
        readonly change: Extract<ReferenceChange, { kind: "bury" }>;
        readonly targetId: string;
      }
    | undefined
  >(undefined);
  const targetRef = useRef<HTMLButtonElement>(null);
  // The last request that moved focus. Each one moves it only once.
  const movedFocusRef = useRef<typeof requestedFocus>(undefined);
  const view = useMemo(() => {
    const { searched, inView } = referencesInView(
      references,
      search,
      hideChecked,
    );
    return { searched, inView, ...splitReferences(inView) };
  }, [hideChecked, references, search]);
  const save = useCallback(
    (change: ReferenceChange): Promise<boolean> =>
      request(
        () => changeZoteroReferenceAction(grimoireId, passageId, change),
        () => {
          showChange(change);
        },
      ),
    [passageId, grimoireId, request, showChange],
  );
  function edit(change: ReferenceChange): void {
    if (change.kind === "bury") {
      let targetId = change.id;
      if (change.buried) {
        const { open } = view;
        const index = open.findIndex(({ id }) => id === change.id);
        targetId = (open[index + 1] ?? open[index - 1])?.id ?? change.id;
      }
      setRequestedFocus({ change, targetId });
    }
    reportAsyncEventFailure(save(change));
  }
  const move = useCallback(
    (id: string, before: string | undefined): Promise<boolean> =>
      save({ kind: "move", id, before }),
    [save],
  );
  const { searched, inView, open, buried } = view;
  let noMatch: ReactNode;
  if (searched.length === 0 && search.trim() !== "") {
    noMatch = <PassageEmpty>{COPY.noMatch(search.trim())}</PassageEmpty>;
  }
  // Moving a reference among some of them would leave the hidden ones out
  // of place, so the references reorder only while nothing narrows them.
  const onMove: typeof move | undefined =
    search.trim() !== "" || hideChecked ? undefined : move;
  // Wait for the reference's move to commit so the closing menu has released
  // focus.
  const readyFocus: typeof requestedFocus =
    requestedFocus !== undefined &&
    references.some(
      (reference) =>
        reference.id === requestedFocus.change.id &&
        reference.buried === requestedFocus.change.buried,
    )
      ? requestedFocus
      : undefined;
  useEffect(() => {
    if (readyFocus !== undefined && readyFocus !== movedFocusRef.current) {
      movedFocusRef.current = readyFocus;
      targetRef.current?.focus({ preventScroll: readyFocus.change.buried });
    }
  }, [readyFocus]);
  function row(reference: ZoteroReference): JSX.Element {
    const actionsRef: Ref<HTMLButtonElement> =
      readyFocus?.targetId === reference.id ? targetRef : null;
    return (
      <ReferenceRow
        key={reference.id}
        reference={reference}
        checkable={checkable}
        actionsRef={actionsRef}
        onSave={edit}
      />
    );
  }
  return (
    <>
      <FilterStatus
        hidden={searched.length - inView.length}
        of={searched.length}
        onClear={onClearFilter}
      />
      {open.length > 0 && (
        <ReorderableList
          label={label}
          className={REFERENCE_LIST}
          onMove={onMove}
        >
          {open.map(row)}
        </ReorderableList>
      )}
      {/* The region stays mounted while a search finds references, so a
          screen reader hears when one finds none. */}
      <div role="status" className="empty:sr-only">
        {noMatch}
      </div>
      {inView.length === 0 && searched.length > 0 && (
        <PassageEmpty>{FILTERS_COPY.noMatch}</PassageEmpty>
      )}
      {buried.length > 0 && (
        <PassageSection title={COPY.buried} count={buried.length}>
          <ReorderableList label={COPY.buried} className={REFERENCE_LIST}>
            {buried.map(row)}
          </ReorderableList>
        </PassageSection>
      )}
    </>
  );
}

export { ZoteroReferences };
