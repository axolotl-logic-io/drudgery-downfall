import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { z } from "zod";
import type {
  Citation,
  CitationCollection,
  CitationReference,
} from "@/domain/features/essays/citation.ts";
import { PASSAGE_ID } from "@/domain/features/passages/passage.ts";
import {
  WORKS_CITED_ENTRY,
  ZOTERO_REFERENCE_ID,
} from "@/domain/features/zotero/zotero.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { jsonObject, namedColumns } from "@/server/shared/db/json-columns.ts";
import { jsonRows } from "@/server/shared/db/one-statement.ts";
import { passageOpenTo } from "@/server/shared/db/owner-scope.ts";
import type { essayCitations } from "@/server/shared/db/tables/essays.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";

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

// A citation as a grimoire's page reads it, in Postgres's JSON.
const STORED_CITATION: z.ZodType<StoredCitation> = z.object({
  id: z.string(),
  nodeId: z.string(),
  referenceId: z.string().nullable(),
  referenceHref: z.string().nullable(),
  workKey: z.string(),
  worksCited: z.unknown(),
  defaultText: z.string(),
  ownText: z.string().nullable(),
});

const COLLECTION_ROWS = z.array(
  z.object({
    id: PASSAGE_ID,
    name: z.string(),
    library: z.string(),
    reference: z
      .object({
        id: ZOTERO_REFERENCE_ID,
        itemKey: z.string(),
        entry: WORKS_CITED_ENTRY,
        defaultText: z.string().nullable(),
        href: z.string().nullable(),
        buried: z.boolean(),
      })
      .nullable(),
  }),
);

// The imported references of a query's `quests` row as one JSON column,
// including empty collections. toCitationCollections parses it.
function citationCollectionsColumn(user: UserId): SQL<unknown> {
  const reference = jsonObject({
    id: zoteroReferences.id,
    itemKey: zoteroReferences.itemKey,
    entry: zoteroReferences.entry,
    defaultText: zoteroReferences.defaultCitationText,
    href: zoteroReferences.href,
    buried: zoteroReferences.buried,
  });
  return jsonRows(
    new QueryBuilder()
      .select(
        namedColumns({
          id: passages.id,
          name: passages.name,
          library: zoteroPassages.zoteroUserId,
          reference: sql`case when ${zoteroReferences.id} is not null then ${reference} end`,
        }),
      )
      .from(passages)
      .innerJoin(zoteroPassages, eq(zoteroPassages.listId, passages.id))
      .leftJoin(zoteroReferences, eq(zoteroReferences.listId, passages.id))
      .where(and(eq(passages.questId, quests.id), passageOpenTo(user)))
      .orderBy(
        passages.name,
        passages.id,
        zoteroReferences.position,
        zoteroReferences.id,
      ),
  );
}

function toCitationCollections(column: unknown): CitationCollection[] {
  const rows = COLLECTION_ROWS.parse(column);
  return Array.from(
    Map.groupBy(rows, ({ id }) => id),
    ([id, group]) => ({
      id,
      name: group[0]?.name ?? "",
      references: group.flatMap(
        ({ reference, library }): CitationReference[] => {
          if (reference === null) {
            return [];
          }
          const { itemKey, ...shown } = reference;
          return [{ ...shown, work: workKey(library, itemKey) }];
        },
      ),
    }),
  );
}

export type { StoredCitation };
export {
  citationCollectionsColumn,
  STORED_CITATION,
  toCitation,
  toCitationCollections,
  workKey,
};
