// A Zotero List passage as its page shows it to the viewer: the passage, and
// its references with their checkmarks. zotero-passage-writes.ts names the
// files with the writes that change them.
import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { Passage } from "@/domain/features/passages/passage.ts";
import {
  SYNC_RESULT,
  WORKS_CITED_ENTRY,
} from "@/domain/features/zotero/zotero.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  zoteroPassageOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import {
  orNull,
  type Row,
  readObject,
  readRows,
} from "@/server/shared/db/read-rows.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";

// The fields of a reference that Overview shows.
const REFERENCE_SUMMARY_FIELDS = {
  id: zoteroReferences.id,
  entry: sql`${zoteroReferences.entry}`.mapWith(WORKS_CITED_ENTRY.parse),
  buried: zoteroReferences.buried,
} as const;

// The fields of a reference that its passage's page shows.
const REFERENCE_FIELDS = {
  ...REFERENCE_SUMMARY_FIELDS,
  href: zoteroReferences.href,
  checked: zoteroReferences.checked,
} as const;

// The fields of a Zotero List that its page shows beside its references.
const ZOTERO_FIELDS = {
  collectionName: zoteroPassages.collectionName,
  // Whether its references show checkmarks.
  checkable: zoteroPassages.checkable,
  // The end of the last successful sync.
  syncedAt: zoteroPassages.syncedAt,
  unavailable: zoteroPassages.unavailable,
  lastSync: sql`${zoteroPassages.lastSync}`.mapWith(SYNC_RESULT.parse),
} as const;

type ZoteroRow = Row<typeof ZOTERO_FIELDS> & {
  readonly references: readonly Row<typeof REFERENCE_FIELDS>[];
};

// The Zotero List of a query's `passages` row, or null when the row isn't one.
function zoteroColumn(user: UserId): SQL<ZoteroRow | null> {
  const references = readRows(REFERENCE_FIELDS, (select) =>
    select
      .from(zoteroReferences)
      .where(
        and(
          eq(zoteroReferences.passageId, passages.id),
          zoteroReferenceOpenTo(user),
        ),
      )
      .orderBy(zoteroReferences.position, zoteroReferences.id),
  );
  const passage = readObject({ ...ZOTERO_FIELDS, references });
  const found = new QueryBuilder()
    .select({ passage })
    .from(zoteroPassages)
    .where(
      and(
        eq(zoteroPassages.passageId, passages.id),
        eq(zoteroPassages.grimoireId, passages.grimoireId),
        zoteroPassageOpenTo(user),
      ),
    );
  return orNull(sql`${found}`.mapWith(passage.decoder));
}

function toZoteroPassage(
  passage: Passage,
  row: ZoteroRow | null,
): ZoteroPassage | undefined {
  if (row === null) {
    return undefined;
  }
  return {
    passage,
    ...row,
    unavailable: row.unavailable ?? undefined,
    references: row.references.map((reference) => ({
      ...reference,
      href: reference.href ?? undefined,
    })),
  };
}

export type { REFERENCE_FIELDS, ZOTERO_FIELDS };
export { REFERENCE_SUMMARY_FIELDS, toZoteroPassage, zoteroColumn };
