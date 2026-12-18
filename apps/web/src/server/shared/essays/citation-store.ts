import { and, eq, inArray, or } from "drizzle-orm";
import { passageOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { getDb, type Transaction } from "@/server/infrastructure/db/client.ts";
import { essayCitations, outlineNodes } from "@/server/infrastructure/db/tables/essays.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import { zoteroPassages, zoteroReferences } from "@/server/infrastructure/db/tables/zotero.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import { PASSAGE_ID, type PassageId } from "@/shared/domain/passages/passage.ts";
import {
  WORKS_CITED_ENTRY,
  ZOTERO_REFERENCE_ID,
  type ZoteroReferenceId,
} from "@/shared/domain/zotero/zotero.ts";
import type {
  Citation,
  CitationCollection,
  CitationReference,
} from "@/shared/domain/essays/citation.ts";

type StoredCitation = typeof essayCitations.$inferSelect;
type CitationSource = typeof zoteroReferences.$inferSelect & {
  readonly workKey: string;
};

function workKey(library: string, item: string): string {
  return `${library}:${item}`;
}

function toCitation(row: StoredCitation): Citation {
  return {
    id: row.id,
    text: row.ownText ?? row.defaultText,
    defaultText: row.defaultText,
    ownText: row.ownText,
    entry: WORKS_CITED_ENTRY.parse(row.worksCited),
    href: row.referenceHref,
    referenceId: ZOTERO_REFERENCE_ID.nullable().parse(row.referenceId),
  };
}

// The quest's imported references, including empty collections.
async function citationCollections(
  user: UserId,
  questId: GrimoireId,
): Promise<CitationCollection[]> {
  const rows = await getDb()
    .select({
      id: passages.id,
      name: passages.name,
      library: zoteroPassages.zoteroUserId,
      reference: zoteroReferences,
    })
    .from(passages)
    .innerJoin(zoteroPassages, eq(zoteroPassages.listId, passages.id))
    .leftJoin(zoteroReferences, eq(zoteroReferences.listId, passages.id))
    .where(and(eq(passages.questId, questId), passageOpenTo(user)))
    .orderBy(passages.name, passages.id, zoteroReferences.position);
  return Array.from(
    Map.groupBy(rows, ({ id }) => id),
    ([id, group]) => ({
      id: PASSAGE_ID.parse(id),
      name: group[0]?.name ?? "",
      references: group.flatMap(
        ({ reference, library }): CitationReference[] => {
          if (reference === null) {
            return [];
          }
          return [
            {
              id: ZOTERO_REFERENCE_ID.parse(reference.id),
              work: workKey(library, reference.itemKey),
              entry: WORKS_CITED_ENTRY.parse(reference.entry),
              defaultText: reference.defaultCitationText,
              href: reference.href,
              buried: reference.buried,
            },
          ];
        },
      ),
    }),
  );
}

// Zotero sync locks its list before updating references or detaching
// citations. Keep the same lock order for saves that carry or add citations.
async function lockCitationSources(
  tx: Transaction,
  {
    questId,
    essayId,
  }: { readonly questId: GrimoireId; readonly essayId: PassageId },
  {
    citationIds,
    referenceIds,
  }: {
    readonly citationIds: readonly string[];
    readonly referenceIds: readonly ZoteroReferenceId[];
  },
): Promise<Map<string, CitationSource>> {
  if (citationIds.length === 0) {
    return new Map();
  }
  const carried = tx
    .select({ id: essayCitations.referenceId })
    .from(essayCitations)
    .innerJoin(outlineNodes, eq(outlineNodes.id, essayCitations.nodeId))
    .where(
      and(
        eq(outlineNodes.essayId, essayId),
        inArray(essayCitations.id, citationIds),
      ),
    );
  const sources = tx
    .select({ id: zoteroReferences.listId })
    .from(zoteroReferences)
    .where(
      or(
        inArray(zoteroReferences.id, referenceIds),
        inArray(zoteroReferences.id, carried),
      ),
    );
  await tx
    .select({ id: zoteroPassages.listId })
    .from(zoteroPassages)
    .where(
      and(
        eq(zoteroPassages.questId, questId),
        inArray(zoteroPassages.listId, sources),
      ),
    )
    .orderBy(zoteroPassages.listId)
    .for("share");
  if (referenceIds.length === 0) {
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
        inArray(zoteroReferences.id, referenceIds),
      ),
    );
  return new Map(
    rows.map(({ reference, library }) => [
      reference.id,
      { ...reference, workKey: workKey(library, reference.itemKey) },
    ]),
  );
}

export type { StoredCitation };
export { citationCollections, lockCitationSources, toCitation };
