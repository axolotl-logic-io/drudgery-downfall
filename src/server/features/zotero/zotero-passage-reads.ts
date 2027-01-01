import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { WORKS_CITED_ENTRY } from "@/domain/features/zotero/zotero.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { zoteroPassageOpenTo, zoteroReferenceOpenTo } from "@/server/shared/db/owner-scope.ts";
import { orNull, type Row, readObject, readRows } from "@/server/shared/db/read-rows.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { zoteroPassages, zoteroReferences } from "@/server/shared/db/tables/zotero.ts";

const REFERENCE_SUMMARY_FIELDS = {
  id: zoteroReferences.id,
  entry: sql`${zoteroReferences.entry}`.mapWith(WORKS_CITED_ENTRY.parse),
  buried: zoteroReferences.buried,
} as const;

const REFERENCE_FIELDS = {
  ...REFERENCE_SUMMARY_FIELDS,
  href: zoteroReferences.href,
  checked: zoteroReferences.checked,
} as const;

const ZOTERO_FIELDS = {
  collectionName: zoteroPassages.collectionName,
  checkable: zoteroPassages.checkable,
  /** The days of the week that someone means to read on. */
  workDays: passages.days,
  syncedAt: zoteroPassages.syncedAt,
  unavailable: zoteroPassages.unavailable,
  lastSyncProblem: zoteroPassages.lastSyncProblem,
} as const;

type ZoteroRow = Row<typeof ZOTERO_FIELDS> & {
  readonly references: readonly Row<typeof REFERENCE_FIELDS>[];
};

function zoteroColumn(user: UserId): SQL<ZoteroRow | null> {
  const references = readRows(REFERENCE_FIELDS, (select) =>
    select
      .from(zoteroReferences)
      .where(and(eq(zoteroReferences.passageId, passages.id), zoteroReferenceOpenTo(user)))
      .orderBy(zoteroReferences.position, zoteroReferences.id),
  );
  const passage = readObject({ ...ZOTERO_FIELDS, references });
  const found = new QueryBuilder()
    .select({ passage })
    .from(zoteroPassages)
    .where(
      and(
        eq(zoteroPassages.passageId, passages.id),
        eq(zoteroPassages.goalId, passages.goalId),
        zoteroPassageOpenTo(user),
      ),
    );
  return orNull(sql`${found}`.mapWith(passage.decoder));
}

function toZoteroPassage(passage: Passage, row: ZoteroRow | null): ZoteroPassage {
  if (row === null) {
    throw new Error("The Zotero List's read came back empty");
  }
  return { passage, ...row };
}

export type { REFERENCE_FIELDS, ZOTERO_FIELDS };
export { REFERENCE_SUMMARY_FIELDS, toZoteroPassage, zoteroColumn };
