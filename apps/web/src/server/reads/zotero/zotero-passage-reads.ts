// The Zotero Collection lists a quest's pages show, as the viewer sees them:
// each list, its references with their checkmarks and notes, and the notes
// waiting for the next sync. The writes that change them are in
// src/server/writes/zotero/zotero-passage-store.ts.

import { and, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { type Database, getDb } from "@/server/infrastructure/db/client.ts";
import {
  passageOpenTo,
  zoteroNoteOpenTo,
  zoteroPassageOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/infrastructure/db/owner-scope.ts";
import { keepRead } from "@/server/infrastructure/db/read-cache.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import {
  zoteroNotes,
  zoteroPassages,
  zoteroReferences,
} from "@/server/infrastructure/db/tables/zotero.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { orUndefined } from "@/server/shared/zotero/zotero-values.ts";
import type {
  ZoteroPassage,
  ZoteroReference,
  ZoteroReferenceNote,
  ZoteroReferenceSummary,
} from "@/shared/contracts/zotero/zotero-passage.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import {
  PASSAGE_ID,
  type PassageId,
} from "@/shared/domain/passages/passage.ts";
import {
  SYNC_RESULT,
  UNAVAILABLE,
  WORKS_CITED_ENTRY,
  ZOTERO_NOTE_ID,
  ZOTERO_REFERENCE_ID,
} from "@/shared/domain/zotero/zotero.ts";

type ReferenceRow = typeof zoteroReferences.$inferSelect;

function toReference(
  row: ReferenceRow,
  notes: readonly ZoteroReferenceNote[],
): ZoteroReference {
  return {
    ...referenceSummary(row),
    href: orUndefined(row.href),
    checked: orUndefined(row.checked),
    pending: orUndefined(row.pending),
    notes,
  };
}

function referenceSummary({
  id,
  entry,
  buried,
}: Pick<ReferenceRow, "id" | "entry" | "buried">): ZoteroReferenceSummary {
  return {
    id: ZOTERO_REFERENCE_ID.parse(id),
    entry: WORKS_CITED_ENTRY.parse(entry),
    buried,
  };
}

async function readZoteroReferences(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<ZoteroReferenceSummary[]> {
  "use cache";
  keepRead(user, [questId]);
  return await withAppErrors("readZoteroReferences", async () => {
    const rows = await getDb()
      .select({
        id: zoteroReferences.id,
        entry: zoteroReferences.entry,
        buried: zoteroReferences.buried,
      })
      .from(zoteroReferences)
      .where(
        and(
          eq(zoteroReferences.questId, questId),
          eq(zoteroReferences.listId, listId),
          zoteroReferenceOpenTo(user),
        ),
      )
      .orderBy(zoteroReferences.position, zoteroReferences.id);
    return rows.map(referenceSummary);
  });
}

const noteOwners = alias(users, "note_owners");

// The list's notes as user sees them, by their item's key.
async function readNotes(
  db: Database,
  user: UserId,
  listId: PassageId,
): Promise<Map<string, ZoteroReferenceNote[]>> {
  const rows = await db
    .select({ note: zoteroNotes, author: users.name, owner: noteOwners.name })
    .from(zoteroNotes)
    .innerJoin(quests, eq(quests.id, zoteroNotes.questId))
    .innerJoin(noteOwners, eq(noteOwners.id, quests.userId))
    .leftJoin(users, eq(users.id, zoteroNotes.writtenBy))
    .where(and(eq(zoteroNotes.listId, listId), zoteroNoteOpenTo(user)))
    .orderBy(zoteroNotes.position, zoteroNotes.id);
  const byItem = new Map<string, ZoteroReferenceNote[]>();
  for (const { note, author, owner } of rows) {
    let by = owner ?? undefined;
    if (note.writtenBy !== null) {
      by = author ?? undefined;
    }
    byItem.set(note.itemKey, [
      ...(byItem.get(note.itemKey) ?? []),
      {
        id: ZOTERO_NOTE_ID.parse(note.id),
        text: note.pending ?? note.text,
        waiting: note.pending !== null,
        editable: note.plain,
        author: by,
      },
    ]);
  }
  return byItem;
}

async function readOne(
  db: Database,
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<ZoteroPassage | undefined> {
  const [row] = await db
    .select({ list: passages, zotero: zoteroPassages })
    .from(zoteroPassages)
    .innerJoin(passages, eq(passages.id, zoteroPassages.listId))
    .where(
      and(
        eq(zoteroPassages.listId, listId),
        eq(zoteroPassages.questId, questId),
        zoteroPassageOpenTo(user),
        passageOpenTo(user),
      ),
    );
  if (row === undefined) {
    return undefined;
  }
  const [rows, notes] = await Promise.all([
    db
      .select()
      .from(zoteroReferences)
      .where(
        and(eq(zoteroReferences.listId, listId), zoteroReferenceOpenTo(user)),
      )
      .orderBy(zoteroReferences.position, zoteroReferences.id),
    readNotes(db, user, listId),
  ]);
  const references = rows.map((reference) =>
    toReference(reference, notes.get(reference.itemKey) ?? []),
  );
  const waitingNotes = [...notes.values()]
    .flat()
    .filter(({ waiting }) => waiting).length;
  const { zotero } = row;
  const checkmarkTag = orUndefined(zotero.checkmarkTag);
  const checkmarksShown =
    checkmarkTag !== undefined && zotero.tagRead === checkmarkTag;
  const unavailable = UNAVAILABLE.safeParse(zotero.unavailable).data;
  return {
    list: {
      id: PASSAGE_ID.parse(row.list.id),
      name: row.list.name,
      type: "zotero-collection",
      position: row.list.position,
      version: row.list.version,
    },
    collectionName: zotero.collectionName,
    checkmarkTag,
    checkmarksShown,
    markable: checkmarksShown && unavailable === undefined,
    syncedAt: zotero.syncedAt,
    unavailable,
    lastSync: SYNC_RESULT.parse(zotero.lastSync),
    references,
    pending:
      references.filter(({ pending }) => pending !== undefined).length +
      waitingNotes,
  };
}

// The quest's Zotero Collection list, as user sees it, or undefined when it
// isn't one or isn't open to them.
async function readZoteroPassage(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<ZoteroPassage | undefined> {
  "use cache";
  keepRead(user, [questId]);
  return await withAppErrors("readZoteroList", () =>
    readOne(getDb(), user, questId, listId),
  );
}

export type { ReferenceRow };
export { readZoteroPassage, readZoteroReferences };
