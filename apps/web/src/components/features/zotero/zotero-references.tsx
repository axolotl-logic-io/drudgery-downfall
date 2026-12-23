"use client";

import {
  type JSX,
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
import { PASSAGES_COPY } from "@/copy/features/passages/passages.ts";
import { ZOTERO_COPY } from "@/copy/features/zotero/zotero.ts";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ReferenceChange } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroReference } from "@/domain/features/zotero/zotero-passage.ts";
import type { GrimoireId } from "@/domain/shared/ids.ts";
import { useRequest } from "@/hooks/shared/use-request.ts";
import { REFERENCE_LIST, WORKS_COLUMNS } from "./reference-classes.ts";
import { ReferenceRow } from "./reference-row.tsx";
import {
  filtersOn,
  noteNumerals,
  type ReferenceFilters,
  referencesInView,
  splitReferences,
} from "./reference-view.ts";

const WORKS_LABEL =
  "flex items-center gap-2 after:h-px after:flex-1 after:bg-line/40";
const COPY: typeof ZOTERO_COPY.list = ZOTERO_COPY.list;
const FILTERS_COPY: typeof ZOTERO_COPY.filters = ZOTERO_COPY.filters;

// How many references the filters hide from the search's, with a way to
// clear them. Its status region stays mounted while nothing is hidden.
function FilterStatus({
  hidden,
  of,
  onClear,
}: {
  readonly hidden: number;
  readonly of: number;
  readonly onClear: () => void;
}): JSX.Element {
  let text: string | undefined;
  if (hidden > 0) {
    text = FILTERS_COPY.hidden(hidden, of);
  }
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

// A Zotero List passage's references in the list's order, narrowed by
// the search and the filters, with the buried ones under Buried. Everyone
// in the quest may reorder the others while nothing narrows them, bury and
// unbury them, and mark them when markable; each mark waits for the
// owner's next sync, while the order and burials stay in Drudgery's Downfall.
function ZoteroReferences({
  questId,
  listId,
  label,
  references,
  showChange,
  checkmarks,
  notesOpen,
  search,
  filters,
  onClearFilters,
}: {
  readonly questId: GrimoireId;
  readonly listId: PassageId;
  readonly label: string;
  readonly references: readonly ZoteroReference[];
  readonly showChange: (change: ReferenceChange) => void;
  readonly checkmarks: "markable" | "shown" | "hidden";
  // Whether people may add and edit notes: while the list's collection is
  // available.
  readonly notesOpen: boolean;
  readonly search: string;
  readonly filters: ReferenceFilters;
  readonly onClearFilters: () => void;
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
  const view = useMemo(() => {
    const { searched, inView } = referencesInView(references, search, filters);
    return { searched, inView, ...splitReferences(inView) };
  }, [filters, references, search]);
  const save = useCallback(
    (change: ReferenceChange): Promise<boolean> =>
      request(
        () => changeZoteroReferenceAction(questId, listId, change),
        () => {
          showChange(change);
        },
      ),
    [listId, questId, request, showChange],
  );
  const edit = useCallback(
    (change: ReferenceChange): void => {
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
    },
    [save, view],
  );
  const move = useCallback(
    (id: string, before: string | undefined): Promise<boolean> =>
      save({ kind: "move", id, before }),
    [save],
  );
  const { searched, inView, open, buried } = view;
  // Moving a reference among some of them would leave the hidden ones out
  // of place, so the references reorder only while nothing narrows them.
  let onMove: typeof move | undefined = move;
  if (search.trim() !== "" || filtersOn(filters) > 0) {
    onMove = undefined;
  }
  // Wait for the reference's move to commit so the closing menu has released focus.
  let readyFocus: typeof requestedFocus;
  if (
    requestedFocus !== undefined &&
    references.some(
      (reference) =>
        reference.id === requestedFocus.change.id &&
        reference.buried === requestedFocus.change.buried,
    )
  ) {
    readyFocus = requestedFocus;
  }
  useEffect(() => {
    if (readyFocus !== undefined) {
      targetRef.current?.focus({ preventScroll: readyFocus.change.buried });
    }
  }, [readyFocus]);
  // The notes are numbered down the page: the list, then Buried.
  const numerals = noteNumerals([...open, ...buried]);
  function row(reference: ZoteroReference): JSX.Element {
    let actionsRef: Ref<HTMLButtonElement> = null;
    if (readyFocus?.targetId === reference.id) {
      actionsRef = targetRef;
    }
    return (
      <ReferenceRow
        key={reference.id}
        questId={questId}
        listId={listId}
        reference={reference}
        checkmarks={checkmarks}
        numerals={numerals.get(reference.id) ?? []}
        notesOpen={notesOpen}
        actionsRef={actionsRef}
        onEdit={edit}
      />
    );
  }
  return (
    <>
      <FilterStatus
        hidden={searched.length - inView.length}
        of={searched.length}
        onClear={onClearFilters}
      />
      {open.length > 0 && (
        <div className={WORKS_COLUMNS}>
          <div
            className="grid grid-cols-works gap-4 px-2.5 pb-1 font-label text-sm font-semibold tracking-(--label-tracking) text-label-ink label-case label-caps @max-works/works:sr-only"
            aria-hidden="true"
          >
            <span className={WORKS_LABEL}>{ZOTERO_COPY.notes.works}</span>
            <span className={WORKS_LABEL}>{ZOTERO_COPY.notes.heading}</span>
          </div>
          <ReorderableList
            label={label}
            className={REFERENCE_LIST}
            onMove={onMove}
          >
            {open.map(row)}
          </ReorderableList>
        </div>
      )}
      {searched.length === 0 && search.trim() !== "" && (
        <PassageEmpty>{COPY.noMatch(search.trim())}</PassageEmpty>
      )}
      {inView.length === 0 && searched.length > 0 && (
        <PassageEmpty>{FILTERS_COPY.noMatch}</PassageEmpty>
      )}
      {buried.length > 0 && (
        <PassageSection title={COPY.buried} count={buried.length}>
          <div className={WORKS_COLUMNS}>
            <ReorderableList label={COPY.buried} className={REFERENCE_LIST}>
              {buried.map(row)}
            </ReorderableList>
          </div>
        </PassageSection>
      )}
    </>
  );
}

export { ZoteroReferences };
