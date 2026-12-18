import { and, eq } from "drizzle-orm";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { passageOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import type { essayCitations } from "@/server/infrastructure/db/tables/essays.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/infrastructure/db/tables/zotero.ts";
import type {
  Citation,
  CitationCollection,
  CitationReference,
} from "@/shared/domain/essays/citation.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import { PASSAGE_ID } from "@/shared/domain/passages/passage.ts";
import {
  WORKS_CITED_ENTRY,
  ZOTERO_REFERENCE_ID,
} from "@/shared/domain/zotero/zotero.ts";

type StoredCitation = typeof essayCitations.$inferSelect;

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

export type { StoredCitation };
export { citationCollections, toCitation, workKey };
