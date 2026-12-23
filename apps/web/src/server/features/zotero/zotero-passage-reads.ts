// A Zotero List passage as its page shows it to the viewer: the list, and its
// references with their checkmarks. zotero-passage-writes.ts names the files
// with the writes that change them.
import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { Passage } from "@/domain/features/passages/passage.ts";
import {
  SYNC_RESULT,
  UNAVAILABLE,
  WORKS_CITED_ENTRY,
  ZOTERO_REFERENCE_ID,
} from "@/domain/features/zotero/zotero.ts";
import type { ZoteroPassage } from "@/domain/features/zotero/zotero-passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { orUndefined } from "@/server/features/zotero/zotero-values.ts";
import { jsonObject, namedColumns } from "@/server/shared/db/json-columns.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  zoteroPassageOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";

const STORED = z
  .object({
    collectionName: z.string(),
    checkable: z.boolean(),
    syncedAt: JSON_INSTANT,
    unavailable: UNAVAILABLE.nullable().transform(orUndefined),
    lastSync: SYNC_RESULT,
    references: z.array(
      z.object({
        id: ZOTERO_REFERENCE_ID,
        entry: WORKS_CITED_ENTRY,
        buried: z.boolean(),
        href: z.string().nullable().transform(orUndefined),
        checked: z.boolean(),
      }),
    ),
  })
  .nullable();

function referencesColumn(user: UserId): SQL<unknown> {
  return jsonRows(
    new QueryBuilder()
      .select(
        namedColumns({
          id: zoteroReferences.id,
          entry: zoteroReferences.entry,
          buried: zoteroReferences.buried,
          href: zoteroReferences.href,
          checked: zoteroReferences.checked,
        }),
      )
      .from(zoteroReferences)
      .where(
        and(
          eq(zoteroReferences.listId, passages.id),
          zoteroReferenceOpenTo(user),
        ),
      )
      .orderBy(zoteroReferences.position, zoteroReferences.id),
  );
}

// The Zotero List of a query's `lists` row as one JSON column, or null when
// the row isn't one. toZoteroPassage parses the column.
function zoteroColumn(user: UserId): SQL<unknown> {
  const list = jsonObject({
    collectionName: zoteroPassages.collectionName,
    checkable: zoteroPassages.checkable,
    syncedAt: zoteroPassages.syncedAt,
    unavailable: zoteroPassages.unavailable,
    lastSync: zoteroPassages.lastSync,
    references: referencesColumn(user),
  });
  return sql<unknown>`(select ${list} from ${zoteroPassages} where ${and(
    eq(zoteroPassages.listId, passages.id),
    eq(zoteroPassages.questId, passages.questId),
    zoteroPassageOpenTo(user),
  )})`;
}

function toZoteroPassage(
  list: Passage,
  column: unknown,
): ZoteroPassage | undefined {
  const row = STORED.parse(column);
  if (row === null) {
    return undefined;
  }
  return { list, ...row };
}

export { toZoteroPassage, zoteroColumn };
