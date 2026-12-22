import { and, eq, inArray, type SQLWrapper, sql } from "drizzle-orm";
import type { CitationChange } from "@/domain/essays/citation.ts";
import type { NodeId } from "@/domain/essays/outline.ts";
import type { ZoteroReferenceId } from "@/domain/zotero/zotero.ts";
import {
  type StoredCitation,
  workKey,
} from "@/server/db/features/essays/citation-reads.ts";
import type { EssayWrite } from "@/server/db/features/essays/essay-scope.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { essayCitations, outlineNodes } from "@/server/db/tables/essays.ts";
import { zoteroPassages, zoteroReferences } from "@/server/db/tables/zotero.ts";
import {
  CITATION_MARKER,
  citationMarker,
} from "@/shared/text/essays/citation-marker.ts";

// What a citation copies from the reference it cites.
type CitationSource = Omit<StoredCitation, "id" | "nodeId" | "ownText">;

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

function markerId(marker: string): string {
  return marker.slice(1, -1).toLowerCase();
}

// The picked references that can be cited, by id. The save holds the quest,
// so a sync, or the removal of a Zotero List, that takes a reference away
// has either finished before this or waits for the save.
async function citationSources(
  { tx, address: { questId } }: EssayWrite,
  pickedIds: readonly ZoteroReferenceId[],
): Promise<ReadonlyMap<string, CitationSource>> {
  if (pickedIds.length === 0) {
    return new Map();
  }
  const rows = await tx
    .select({
      reference: zoteroReferences,
      library: zoteroPassages.zoteroUserId,
    })
    .from(zoteroReferences)
    .innerJoin(
      zoteroPassages,
      eq(zoteroPassages.listId, zoteroReferences.listId),
    )
    .where(
      and(
        eq(zoteroReferences.questId, questId),
        inArray(zoteroReferences.id, pickedIds),
      ),
    );
  return new Map(
    rows.flatMap(({ reference, library }): [string, CitationSource][] => {
      const { id, href, entry, defaultCitationText } = reference;
      if (defaultCitationText === null) {
        return [];
      }
      return [
        [
          id,
          {
            referenceId: id,
            referenceHref: href,
            workKey: workKey(library, reference.itemKey),
            worksCited: entry,
            defaultText: defaultCitationText,
          },
        ],
      ];
    }),
  );
}

// The essay's stored citations among ids, by id.
async function storedCitations(
  { tx, address: { essayId } }: EssayWrite,
  ids: readonly string[],
): Promise<ReadonlyMap<string, StoredCitation>> {
  if (ids.length === 0) {
    return new Map();
  }
  const rows = await tx
    .select({ citation: essayCitations })
    .from(essayCitations)
    .innerJoin(outlineNodes, eq(outlineNodes.id, essayCitations.nodeId))
    .where(
      and(eq(outlineNodes.essayId, essayId), inArray(essayCitations.id, ids)),
    );
  return new Map(rows.map(({ citation }) => [citation.id, citation]));
}

// Gives each marker in drafts its own citation, without writing any. A
// citation moves with its marker out of the paragraphs in sources; a marker
// that repeats one, or that another paragraph holds, gets a copy. undefined
// when a picked reference can't be cited.
async function arrangeCitations(
  write: EssayWrite,
  drafts: readonly ParagraphDraft[],
  sources: ReadonlySet<string | undefined>,
  changes: readonly CitationChange[] = [],
): Promise<ArrangedCitations | undefined> {
  const ids = new Set(
    drafts.flatMap(({ content }) =>
      Array.from(content.matchAll(CITATION_MARKER), ([marker]) =>
        markerId(marker),
      ),
    ),
  );
  if (ids.size === 0) {
    return { drafts, citations: [], changed: [] };
  }
  const changeById = new Map(
    changes.filter(({ id }) => ids.has(id)).map((each) => [each.id, each]),
  );
  const pickedIds = [...changeById.values()].flatMap(
    ({ referenceId }) => referenceId ?? [],
  );
  const keptIds = [...ids].filter(
    (id) => changeById.get(id)?.referenceId === undefined,
  );
  const picked = await citationSources(write, pickedIds);
  if (pickedIds.some((id) => !picked.has(id))) {
    return undefined;
  }
  const stored = await storedCitations(write, keptIds);
  const citations: StoredCitation[] = [];
  const changed: StoredCitation[] = [];
  const used = new Set<string>();

  function cite(marker: string, nodeId: NodeId): string {
    const key = markerId(marker);
    const change = changeById.get(key);
    const kept = stored.get(key);
    const source = picked.get(change?.referenceId ?? "") ?? kept;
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

// The query that adds new citations and updates moved or edited ones, for
// saveTogether, if there are any.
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

export { arrangeCitations, citationWrites };
