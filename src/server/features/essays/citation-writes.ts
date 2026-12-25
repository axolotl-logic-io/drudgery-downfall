import { type SQLWrapper, sql } from "drizzle-orm";
import type { CitationChange } from "@/domain/features/essays/citation.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { StoredCitation } from "@/server/features/essays/citation-reads.ts";
import type {
  CitationSource,
  LockedEssay,
} from "@/server/features/essays/essay-lock-reads.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";
import {
  CITATION_MARKER,
  citationIds,
  citationMarker,
  markerId,
} from "@/util/features/essays/citation-marker.ts";

// A paragraph about to be saved.
interface ParagraphDraft {
  readonly id: NodeId;
  readonly content: string;
}

interface ArrangedCitations {
  readonly drafts: readonly ParagraphDraft[];
  // Every citation the drafts carry, and those that are new or changed.
  readonly citations: readonly StoredCitation[];
  readonly changed: readonly StoredCitation[];
}

// The texts without the markers that have no citation to keep or copy, and
// without a text that held nothing else.
function withoutLostMarkers(
  { citations }: LockedEssay,
  texts: readonly string[],
  changes: readonly CitationChange[] = [],
): string[] {
  const picked = new Set(
    changes
      .filter(({ referenceId }) => referenceId !== undefined)
      .map(({ id }) => id),
  );
  return texts
    .map((text) =>
      text
        .replace(CITATION_MARKER, (marker: string) => {
          const id = markerId(marker);
          return citations.has(id) || picked.has(id) ? marker : "";
        })
        .trim(),
    )
    .filter(Boolean);
}

// Gives each marker in drafts its own citation, without writing any. A
// citation moves with its marker out of the paragraphs in sources; a marker
// that repeats one, or that another paragraph holds, gets a copy. undefined
// when a picked reference can't be cited.
function arrangeCitations(
  { citations: stored, references }: LockedEssay,
  drafts: readonly ParagraphDraft[],
  sources: ReadonlySet<string | undefined>,
  changes: readonly CitationChange[] = [],
): ArrangedCitations | undefined {
  const ids = new Set(drafts.flatMap(({ content }) => citationIds(content)));
  if (ids.size === 0) {
    return { drafts, citations: [], changed: [] };
  }
  const changeById = new Map(
    changes.filter(({ id }) => ids.has(id)).map((each) => [each.id, each]),
  );
  if (
    [...changeById.values()].some(
      ({ referenceId }) =>
        referenceId !== undefined && !references.has(referenceId),
    )
  ) {
    return undefined;
  }
  const citations: StoredCitation[] = [];
  const changed: StoredCitation[] = [];
  const used = new Set<string>();

  function cite(marker: string, nodeId: NodeId): string {
    const key = markerId(marker);
    const change = changeById.get(key);
    let kept: StoredCitation | undefined;
    let source: CitationSource | undefined;
    if (change?.referenceId === undefined) {
      kept = stored.get(key);
      source = kept;
    } else {
      source = references.get(change.referenceId);
    }
    if (source === undefined) {
      return marker;
    }
    let ownText = kept?.ownText ?? null;
    if (change !== undefined) {
      ({ ownText } = change);
    }
    // A stale draft can still carry a citation split into another paragraph
    // by the winning save. Keep that paragraph's citation in place.
    let id: string = crypto.randomUUID();
    if (kept !== undefined && sources.has(kept.nodeId) && !used.has(key)) {
      ({ id } = kept);
      used.add(key);
    }
    const citation = { ...source, id, nodeId, ownText };
    citations.push(citation);
    if (id !== kept?.id || nodeId !== kept.nodeId || ownText !== kept.ownText) {
      changed.push(citation);
    }
    return citationMarker(id);
  }

  return {
    drafts: drafts.map(({ id, content }) => ({
      id,
      content: content.replace(CITATION_MARKER, (marker: string) =>
        cite(marker, id),
      ),
    })),
    citations,
    changed,
  };
}

// The query that adds new citations and updates moved or edited ones, if
// there are any.
function citationWrites(
  tx: Transaction,
  citations: readonly StoredCitation[],
): SQLWrapper[] {
  if (citations.length === 0) {
    return [];
  }
  return [
    tx
      .insert(essayCitations)
      .values([...citations])
      .onConflictDoUpdate({
        target: essayCitations.id,
        set: {
          nodeId: sql`excluded.node_id`,
          ownText: sql`excluded.own_text`,
        },
      }),
  ];
}

export type { ArrangedCitations, ParagraphDraft };
export { arrangeCitations, citationWrites, withoutLostMarkers };
