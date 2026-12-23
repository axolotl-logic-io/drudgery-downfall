import { type RefObject, useCallback, useRef, useState } from "react";
import {
  focusParagraph,
  paragraphCaret,
} from "@/components/features/essays/paragraph-dom.ts";
import type {
  Citation,
  CitationChange,
  CitationReference,
} from "@/domain/features/essays/citation.ts";
import {
  CITATION_MARKER,
  citationMarker,
} from "@/util/features/essays/citation-marker.ts";

type CitationSheetMode =
  | { readonly kind: "picker"; readonly marker?: string }
  | { readonly kind: "details"; readonly marker: string };

interface CitationDraft {
  readonly citation: Citation;
  readonly change: CitationChange;
}

interface ParagraphCitations {
  readonly fieldRef: RefObject<HTMLDivElement | null>;
  readonly citationChanges: CitationChange[];
  readonly citations: readonly Citation[];
  readonly activeMarker: string | undefined;
  readonly openPicker: (event: React.MouseEvent<HTMLButtonElement>) => void;
  readonly openCitation: (marker: string, chip: HTMLButtonElement) => void;
  readonly rememberCaret: (offset: number) => void;
  readonly clearCitations: () => void;
  readonly citationSheet: CitationSheetMode | undefined;
  readonly activeCitation: Citation | undefined;
  readonly closeCitation: (isOpen: boolean) => void;
  readonly restoreCitationFocus: () => boolean;
  readonly selectReference: (reference: CitationReference) => void;
  readonly editCitation: (ownText: string | null) => void;
  readonly removeCitation: () => void;
  readonly replaceCitation: () => void;
}

function useParagraphCitations({
  draft,
  originals,
  edit,
}: {
  readonly draft: string;
  readonly originals: readonly Citation[];
  readonly edit: (text: string) => void;
}): ParagraphCitations {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [citationDrafts, setCitationDrafts] = useState<
    ReadonlyMap<string, CitationDraft>
  >(() => new Map());
  const [citationSheet, setCitationSheet] = useState<
    CitationSheetMode | undefined
  >(undefined);
  const caretRef = useRef<number | null>(null);
  const citationReturnRef = useRef<HTMLElement | null>(null);
  const focusAtRef = useRef<number | null>(null);
  const draftMarkers = new Set(
    Array.from(draft.matchAll(CITATION_MARKER), (match) => match[0]),
  );
  const citationChanges = [...citationDrafts]
    .filter(([marker]) => draftMarkers.has(marker))
    .map(([, { change }]) => change);
  const citations = new Map<string, Citation>([
    ...originals.map((citation): [string, Citation] => [
      citationMarker(citation.id),
      citation,
    ]),
    ...Array.from(
      citationDrafts,
      ([marker, { citation }]): [string, Citation] => [marker, citation],
    ),
  ]);
  const rememberCaret = useCallback((offset: number): void => {
    caretRef.current = offset;
  }, []);
  const openPicker = useCallback(
    (event: React.MouseEvent<HTMLButtonElement>): void => {
      const field = fieldRef.current;
      if (field !== null && document.activeElement === field) {
        caretRef.current = paragraphCaret(field);
      }
      citationReturnRef.current = event.currentTarget;
      setCitationSheet({ kind: "picker" });
    },
    [],
  );
  const openCitation = useCallback(
    (marker: string, chip: HTMLButtonElement): void => {
      citationReturnRef.current = chip;
      setCitationSheet({ kind: "details", marker });
    },
    [],
  );
  const closeCitation = useCallback((isOpen: boolean): void => {
    if (!isOpen) {
      setCitationSheet(undefined);
    }
  }, []);
  const restoreCitationFocus = useCallback((): boolean => {
    const field = fieldRef.current;
    const offset = focusAtRef.current;
    focusAtRef.current = null;
    if (field !== null && offset !== null) {
      focusParagraph(field, offset);
    } else {
      citationReturnRef.current?.focus();
    }
    return false;
  }, []);
  const selectReference = useCallback(
    (reference: CitationReference): void => {
      if (reference.defaultText === null || citationSheet?.kind !== "picker") {
        return;
      }
      const id = crypto.randomUUID();
      const marker = citationMarker(id);
      const old = citationSheet.marker;
      let start = Math.min(caretRef.current ?? draft.length, draft.length);
      let end = start;
      if (old !== undefined) {
        start = draft.indexOf(old);
        if (start < 0) {
          return;
        }
        end = start + old.length;
      }
      const citation: Citation = {
        id,
        referenceId: reference.id,
        entry: reference.entry,
        href: reference.href,
        defaultText: reference.defaultText,
        text: reference.defaultText,
        ownText: null,
      };
      setCitationDrafts((pendingCitations) =>
        new Map(pendingCitations).set(marker, {
          citation,
          change: { id, referenceId: reference.id, ownText: null },
        }),
      );
      focusAtRef.current = start + marker.length;
      edit(draft.slice(0, start) + marker + draft.slice(end));
      setCitationSheet(undefined);
    },
    [citationSheet, draft, edit],
  );
  const activeMarker = citationSheet?.marker;
  const activeCitation = citations.get(activeMarker ?? "");
  const editCitation = useCallback(
    (ownText: string | null): void => {
      if (activeMarker === undefined) {
        return;
      }
      const original = originals.find(
        ({ id }) => citationMarker(id) === activeMarker,
      );
      setCitationDrafts((pendingCitations) => {
        const pending = pendingCitations.get(activeMarker);
        const currentCitation = pending?.citation ?? original;
        const updated = new Map(pendingCitations);
        if (original?.ownText === ownText) {
          updated.delete(activeMarker);
        } else if (currentCitation !== undefined) {
          const citation = {
            ...currentCitation,
            ownText,
            text: ownText ?? currentCitation.defaultText,
          };
          updated.set(activeMarker, {
            citation,
            change: { ...pending?.change, id: citation.id, ownText },
          });
        }
        return updated;
      });
      setCitationSheet(undefined);
    },
    [activeMarker, originals],
  );
  const removeCitation = useCallback((): void => {
    if (activeMarker !== undefined) {
      focusAtRef.current = draft.indexOf(activeMarker);
      edit(draft.replace(activeMarker, ""));
      setCitationSheet(undefined);
    }
  }, [activeMarker, draft, edit]);
  const replaceCitation = useCallback((): void => {
    if (activeMarker !== undefined) {
      setCitationSheet({ kind: "picker", marker: activeMarker });
    }
  }, [activeMarker]);
  const clearCitations = useCallback((): void => {
    setCitationDrafts(new Map());
  }, []);
  return {
    fieldRef,
    citationChanges,
    citations: [...citations.values()],
    activeMarker,
    openPicker,
    openCitation,
    rememberCaret,
    clearCitations,
    citationSheet,
    activeCitation,
    closeCitation,
    restoreCitationFocus,
    selectReference,
    editCitation,
    removeCitation,
    replaceCitation,
  };
}

export type { CitationSheetMode, ParagraphCitations };
export { useParagraphCitations };
