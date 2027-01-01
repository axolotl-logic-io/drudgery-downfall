import { type RefObject, useRef, useState } from "react";
import type { Citation, CitationChange } from "@/domain/features/essays/citation.ts";
import { CITATION_MARKER, citationMarker } from "@/shared/features/essays/citation-marker.ts";
import { citationText } from "@/shared/features/essays/paragraph.ts";
import { focusParagraph } from "@/web/features/essays/paragraph-dom.ts";

interface CitationDraft {
  readonly citation: Citation;
  readonly change: CitationChange;
}

interface ParagraphCitations {
  readonly fieldRef: RefObject<HTMLDivElement | null>;
  readonly citationChanges: CitationChange[];
  readonly citations: readonly Citation[];
  readonly activeMarker: string | undefined;
  readonly openCitation: (marker: string, chip: HTMLButtonElement) => void;
  readonly clearCitations: () => void;
  readonly activeCitation: Citation | undefined;
  readonly closeCitation: () => void;
  readonly restoreCitationFocus: () => undefined;
  readonly editCitation: (ownText: string | null) => void;
  readonly removeCitation: () => void;
}

function useParagraphCitations({
  draft,
  originals,
  onText,
}: {
  readonly draft: string;
  readonly originals: readonly Citation[];
  readonly onText: (text: string) => void;
}): ParagraphCitations {
  const fieldRef = useRef<HTMLDivElement>(null);
  const [citationDrafts, setCitationDrafts] = useState<ReadonlyMap<string, CitationDraft>>(
    () => new Map(),
  );
  const [activeMarker, setActiveMarker] = useState<string | undefined>(undefined);
  const citationReturnRef = useRef<HTMLElement | null>(null);
  const focusAtRef = useRef<number | null>(null);
  const draftMarkers = new Set(Array.from(draft.matchAll(CITATION_MARKER), (match) => match[0]));
  const citationChanges = [...citationDrafts]
    .filter(([marker]) => draftMarkers.has(marker))
    .map(([, { change }]) => change);
  const citations = new Map<string, Citation>([
    ...originals.map((citation): [string, Citation] => [citationMarker(citation.id), citation]),
    ...Array.from(citationDrafts, ([marker, { citation }]): [string, Citation] => [
      marker,
      citation,
    ]),
  ]);
  function openCitation(marker: string, chip: HTMLButtonElement): void {
    citationReturnRef.current = chip;
    setActiveMarker(marker);
  }
  function closeCitation(): void {
    setActiveMarker(undefined);
  }
  function restoreCitationFocus(): undefined {
    const field = fieldRef.current;
    const offset = focusAtRef.current;
    focusAtRef.current = null;
    if (field !== null && offset !== null) {
      focusParagraph(field, offset);
    } else {
      citationReturnRef.current?.focus();
    }
  }
  const activeCitation = citations.get(activeMarker ?? "");
  function editCitation(ownText: string | null): void {
    if (activeMarker === undefined) {
      return;
    }
    const original = originals.find(({ id }) => citationMarker(id) === activeMarker);
    setCitationDrafts((pendingCitations) => {
      const pending = pendingCitations.get(activeMarker);
      const currentCitation = pending?.citation ?? original;
      const updated = new Map(pendingCitations);
      if (original?.ownText === ownText) {
        updated.delete(activeMarker);
      } else if (currentCitation !== undefined) {
        const { defaultText } = currentCitation;
        const citation = {
          ...currentCitation,
          ownText,
          text: citationText({ ownText, defaultText }),
        };
        updated.set(activeMarker, {
          citation,
          change: { id: citation.id, ownText },
        });
      }
      return updated;
    });
    setActiveMarker(undefined);
  }
  function removeCitation(): void {
    if (activeMarker !== undefined) {
      focusAtRef.current = draft.indexOf(activeMarker);
      onText(draft.replace(activeMarker, ""));
      setActiveMarker(undefined);
    }
  }
  function clearCitations(): void {
    setCitationDrafts(new Map());
  }
  return {
    fieldRef,
    citationChanges,
    citations: [...citations.values()],
    activeMarker,
    openCitation,
    clearCitations,
    activeCitation,
    closeCitation,
    restoreCitationFocus,
    editCitation,
    removeCitation,
  };
}

export type { ParagraphCitations };
export { useParagraphCitations };
