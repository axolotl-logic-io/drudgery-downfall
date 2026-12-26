import {
  and,
  type Column,
  eq,
  type SQL,
  type SQLWrapper,
  sql,
} from "drizzle-orm";
import type {
  Citation,
  CitationCollection,
} from "@/domain/features/essays/citation.ts";
import { WORKS_CITED_ENTRY } from "@/domain/features/zotero/zotero.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { passageOpenTo } from "@/server/shared/db/owner-scope.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import type { essayCitations } from "@/server/shared/db/tables/essays.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { citationText } from "@/shared/features/essays/paragraph.ts";

type StoredCitation = Readonly<typeof essayCitations.$inferSelect>;

function toCitation(row: StoredCitation): Citation {
  return {
    id: row.id,
    text: citationText(row),
    defaultText: row.defaultText,
    ownText: row.ownText,
    entry: WORKS_CITED_ENTRY.parse(row.worksCited),
    href: row.referenceHref,
    referenceId: row.referenceId,
  };
}

function workKey(library: SQLWrapper, item: Column): SQL<string> {
  return sql<string>`${library} || ':' || ${item}`;
}

const CITATION_REFERENCE_FIELDS = {
  id: zoteroReferences.id,
  work: workKey(zoteroPassages.zoteroUserId, zoteroReferences.itemKey),
  entry: sql`${zoteroReferences.entry}`.mapWith(WORKS_CITED_ENTRY.parse),
  defaultText: zoteroReferences.defaultCitationText,
  href: zoteroReferences.href,
  buried: zoteroReferences.buried,
} as const;

function citationCollectionsColumn(
  user: UserId,
): SQL<readonly CitationCollection[]> {
  const references = readRows(CITATION_REFERENCE_FIELDS, (select) =>
    select
      .from(zoteroReferences)
      .where(eq(zoteroReferences.passageId, passages.id))
      .orderBy(zoteroReferences.position, zoteroReferences.id),
  );
  return readRows(
    { id: passages.id, name: passages.name, references },
    (select) =>
      select
        .from(passages)
        .innerJoin(zoteroPassages, eq(zoteroPassages.passageId, passages.id))
        .where(and(eq(passages.grimoireId, grimoires.id), passageOpenTo(user)))
        .orderBy(passages.name, passages.id),
  );
}

export type { CITATION_REFERENCE_FIELDS, StoredCitation };
export { citationCollectionsColumn, toCitation, workKey };
