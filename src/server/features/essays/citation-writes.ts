import { type SQLWrapper, sql } from "drizzle-orm";
import type { CitationChange } from "@/domain/features/essays/citation.ts";
import type { NodeId } from "@/domain/features/essays/outline.ts";
import type { StoredCitation } from "@/server/features/essays/citation-reads.ts";
import type { LockedEssay } from "@/server/features/essays/essay-lock-reads.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";
import {
  CITATION_MARKER,
  citationMarker,
  markerId,
} from "@/shared/features/essays/citation-marker.ts";

interface ParagraphDraft {
  readonly id: NodeId;
  readonly content: string;
}

interface ArrangedCitations {
  readonly drafts: readonly ParagraphDraft[];
  readonly citations: readonly StoredCitation[];
  readonly changed: readonly StoredCitation[];
}

function withoutLostMarkers({ citations }: LockedEssay, texts: readonly string[]): string[] {
  return texts
    .map((text) =>
      text
        .replace(CITATION_MARKER, (marker: string) =>
          citations.has(markerId(marker)) ? marker : "",
        )
        .trim(),
    )
    .filter(Boolean);
}

function arrangeCitations(
  { citations: stored }: LockedEssay,
  drafts: readonly ParagraphDraft[],
  sources: ReadonlySet<string | undefined>,
  changes: readonly CitationChange[] = [],
): ArrangedCitations {
  const changeById = new Map(changes.map((each) => [each.id, each]));
  const citations: StoredCitation[] = [];
  const changed: StoredCitation[] = [];
  const used = new Set<string>();

  function cite(marker: string, nodeId: NodeId): string {
    const key = markerId(marker);
    const change = changeById.get(key);
    const kept = stored.get(key);
    if (kept === undefined) {
      return marker;
    }
    let { ownText } = kept;
    if (change !== undefined) {
      ({ ownText } = change);
    }
    let id: string = crypto.randomUUID();
    if (sources.has(kept.nodeId) && !used.has(key)) {
      ({ id } = kept);
      used.add(key);
    }
    const citation = { ...kept, id, nodeId, ownText };
    citations.push(citation);
    if (id !== kept.id || nodeId !== kept.nodeId || ownText !== kept.ownText) {
      changed.push(citation);
    }
    return citationMarker(id);
  }

  return {
    drafts: drafts.map(({ id, content }) => ({
      id,
      content: content.replace(CITATION_MARKER, (marker: string) => cite(marker, id)),
    })),
    citations,
    changed,
  };
}

function citationWrites(tx: Transaction, citations: readonly StoredCitation[]): SQLWrapper[] {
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
