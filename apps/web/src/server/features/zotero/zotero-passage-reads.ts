// A Zotero List passage as its page shows it to the viewer: the list, its
// references with their checkmarks and notes, and the notes waiting for the
// next sync. zotero-passage-writes.ts names the files with the writes that
// change them.
import { and, eq, type SQL, sql } from "drizzle-orm";
import { alias, QueryBuilder } from "drizzle-orm/pg-core";
import { z } from "zod";
import type { Passage } from "@/domain/features/passages/passage.ts";
import {
  SYNC_RESULT,
  UNAVAILABLE,
  WORKS_CITED_ENTRY,
  ZOTERO_NOTE_ID,
  ZOTERO_REFERENCE_ID,
} from "@/domain/features/zotero/zotero.ts";
import type {
  ZoteroPassage,
  ZoteroReference,
  ZoteroReferenceNote,
} from "@/domain/features/zotero/zotero-passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { orUndefined } from "@/server/features/zotero/zotero-values.ts";
import { jsonObject, namedColumns } from "@/server/shared/db/json-columns.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  zoteroNoteOpenTo,
  zoteroPassageOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  zoteroNotes,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";

type ReferenceRow = typeof zoteroReferences.$inferSelect;

const STORED = z
  .object({
    collectionName: z.string(),
    checkmarkTag: z.string().nullable(),
    tagRead: z.string().nullable(),
    syncedAt: JSON_INSTANT,
    unavailable: z.string().nullable(),
    lastSync: SYNC_RESULT,
    references: z.array(
      z.object({
        id: ZOTERO_REFERENCE_ID,
        itemKey: z.string(),
        entry: WORKS_CITED_ENTRY,
        buried: z.boolean(),
        href: z.string().nullable(),
        checked: z.boolean().nullable(),
        pending: z.boolean().nullable(),
      }),
    ),
    notes: z.array(
      z.object({
        id: ZOTERO_NOTE_ID,
        itemKey: z.string(),
        text: z.string(),
        waiting: z.boolean(),
        editable: z.boolean(),
        author: z.string().nullable(),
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
          itemKey: zoteroReferences.itemKey,
          entry: zoteroReferences.entry,
          buried: zoteroReferences.buried,
          href: zoteroReferences.href,
          checked: zoteroReferences.checked,
          pending: zoteroReferences.pending,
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

function notesColumn(user: UserId): SQL<unknown> {
  const authors = alias(users, "authors");
  return jsonRows(
    new QueryBuilder()
      .select(
        namedColumns({
          id: zoteroNotes.id,
          itemKey: zoteroNotes.itemKey,
          text: sql`coalesce(${zoteroNotes.pending}, ${zoteroNotes.text})`,
          waiting: sql`${zoteroNotes.pending} is not null`,
          editable: zoteroNotes.plain,
          // A note written in Zotero is by the quest's owner.
          author: sql`case when ${zoteroNotes.writtenBy} is null then ${users.name} else ${authors.name} end`,
        }),
      )
      .from(zoteroNotes)
      .leftJoin(authors, eq(authors.id, zoteroNotes.writtenBy))
      .where(and(eq(zoteroNotes.listId, passages.id), zoteroNoteOpenTo(user)))
      .orderBy(zoteroNotes.position, zoteroNotes.id),
  );
}

// The Zotero List of a query's `lists` row as one JSON column, or null when
// the row isn't one. The query must join the quest's owner as `users`.
// toZoteroPassage parses the column.
function zoteroColumn(user: UserId): SQL<unknown> {
  const list = jsonObject({
    collectionName: zoteroPassages.collectionName,
    checkmarkTag: zoteroPassages.checkmarkTag,
    tagRead: zoteroPassages.tagRead,
    syncedAt: zoteroPassages.syncedAt,
    unavailable: zoteroPassages.unavailable,
    lastSync: zoteroPassages.lastSync,
    references: referencesColumn(user),
    notes: notesColumn(user),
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
  const byItem = Map.groupBy(row.notes, ({ itemKey }) => itemKey);
  const references = row.references.map(
    ({
      id,
      itemKey,
      entry,
      buried,
      href,
      checked,
      pending,
    }): ZoteroReference => ({
      id,
      entry,
      buried,
      href: orUndefined(href),
      checked: orUndefined(checked),
      pending: orUndefined(pending),
      notes: (byItem.get(itemKey) ?? []).map(
        ({ itemKey: _key, author, ...note }): ZoteroReferenceNote => ({
          ...note,
          author: orUndefined(author),
        }),
      ),
    }),
  );
  const checkmarkTag = orUndefined(row.checkmarkTag);
  const areCheckmarksShown =
    checkmarkTag !== undefined && row.tagRead === checkmarkTag;
  const unavailable = UNAVAILABLE.safeParse(row.unavailable).data;
  return {
    list,
    collectionName: row.collectionName,
    checkmarkTag,
    checkmarksShown: areCheckmarksShown,
    markable: areCheckmarksShown && unavailable === undefined,
    syncedAt: row.syncedAt,
    unavailable,
    lastSync: row.lastSync,
    references,
    pending:
      references.filter(({ pending }) => pending !== undefined).length +
      row.notes.filter(({ waiting }) => waiting).length,
  };
}

export type { ReferenceRow };
export { toZoteroPassage, zoteroColumn };
