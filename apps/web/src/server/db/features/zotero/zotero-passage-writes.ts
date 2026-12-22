// Adding a Zotero List passage to its owner's quest with the references and
// notes it imported, dropping the changes that wait in it, and removing it.
// The other writes are beside this one: zotero-settings-writes.ts,
// zotero-reference-writes.ts, zotero-note-writes.ts and
// zotero-sync-writes.ts. Everyone a quest is open to may read its Zotero
// List passages, mark their references and write notes on them; the rest is
// its owner's (src/server/db/shared/owner-scope.ts).

import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import {
  PASSAGE_ID,
  type PassageId,
  type PassageNameConflict,
} from "@/domain/passages/passage.ts";
import type { SyncResult } from "@/domain/zotero/zotero.ts";
import { findPassageNameConflict } from "@/server/db/features/passages/passage-name-reads.ts";
import { arrivingPassagePlacement } from "@/server/db/features/passages/passage-pin-writes.ts";
import {
  positionNotes,
  readNoteValues,
  referenceValues,
  type SyncedReference,
} from "@/server/db/features/zotero/zotero-synced-values.ts";
import { passageNameOf } from "@/server/db/features/zotero/zotero-values.ts";
import {
  lockOwnedGrimoire,
  lockOwnedZoteroPassage,
} from "@/server/db/features/zotero/zotero-write-locks.ts";
import {
  passageOwnedBy,
  zoteroNoteOwnedBy,
  zoteroReferenceOwnedBy,
} from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import { passages } from "@/server/db/tables/passages.ts";
import {
  zoteroNotes,
  zoteroPassages,
  zoteroReferences,
} from "@/server/db/tables/zotero.ts";
import type { ZoteroNote } from "@/server/infrastructure/zotero/zotero-library-notes.ts";

// Adds a Zotero List passage at the end of the owner's quest, holding
// the items in their order with their notes, as one successful import.
// Undefined when the quest isn't the owner's.
async function insertZoteroPassage(
  owner: UserId,
  questId: GrimoireId,
  source: {
    readonly zoteroUserId: string;
    readonly collectionKey: string;
    readonly collectionName: string;
    readonly checkmarkTag: string | undefined;
  },
  {
    items,
    notes,
    syncedAt,
  }: {
    readonly items: readonly SyncedReference[];
    readonly notes: readonly ZoteroNote[];
    readonly syncedAt: Date;
  },
): Promise<PassageId | PassageNameConflict | undefined> {
  const created = await writeTransaction(
    "insertZoteroPassage",
    async (tx): Promise<PassageId | PassageNameConflict | undefined> => {
      if ((await lockOwnedGrimoire(tx, owner, questId)) === "missing") {
        return undefined;
      }
      const name = passageNameOf(source.collectionName);
      const conflict = await findPassageNameConflict(tx, questId, name);
      if (conflict !== undefined) {
        return conflict;
      }
      const { position, pinnedPosition } = await arrivingPassagePlacement(
        tx,
        questId,
      );
      const [added] = await tx
        .insert(passages)
        .values({
          questId,
          name,
          type: "zotero-collection",
          position,
          pinnedPosition,
        })
        .returning({ id: passages.id });
      if (added === undefined) {
        throw new Error("Inserting a list returned no list");
      }
      const listId = PASSAGE_ID.parse(added.id);
      const result: SyncResult = {
        kind: "synced",
        at: syncedAt.toISOString(),
        sent: 0,
        notesSent: 0,
        skipped: [],
        waiting: 0,
      };
      await tx.insert(zoteroPassages).values({
        listId,
        questId,
        zoteroUserId: source.zoteroUserId,
        collectionKey: source.collectionKey,
        collectionName: source.collectionName,
        checkmarkTag: source.checkmarkTag ?? null,
        tagRead: source.checkmarkTag ?? null,
        syncedAt,
        lastSync: result,
      });
      const values = referenceValues({ questId, listId }, items);
      if (values.length > 0) {
        await tx.insert(zoteroReferences).values(values);
      }
      const noteRows = positionNotes(
        notes.map(readNoteValues),
        new Set(items.map(({ key }) => key)),
      ).map((note) => ({ ...note, questId, listId }));
      if (noteRows.length > 0) {
        await tx.insert(zoteroNotes).values(noteRows);
      }
      return listId;
    },
  );
  if (typeof created === "string") {
    expireReads({ quests: [questId] });
  }
  return created;
}

// Drops every pending checkmark change and waiting note in the owner's
// list: a note no sync added yet goes. "missing" when the list isn't the
// owner's.
async function discardZoteroChanges(
  owner: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<"discarded" | "missing"> {
  const outcome = await writeTransaction("discardZoteroChanges", async (tx) => {
    if (
      (await lockOwnedZoteroPassage(tx, owner, questId, listId)) === undefined
    ) {
      return "missing";
    }
    await tx
      .update(zoteroReferences)
      .set({
        pending: null,
        markRevision: sql`${zoteroReferences.markRevision} + 1`,
      })
      .where(
        and(
          eq(zoteroReferences.listId, listId),
          isNotNull(zoteroReferences.pending),
          zoteroReferenceOwnedBy(owner),
        ),
      );
    await tx
      .delete(zoteroNotes)
      .where(
        and(
          eq(zoteroNotes.listId, listId),
          isNull(zoteroNotes.noteKey),
          zoteroNoteOwnedBy(owner),
        ),
      );
    await tx
      .update(zoteroNotes)
      .set({
        pending: null,
        revision: sql`${zoteroNotes.revision} + 1`,
      })
      .where(
        and(
          eq(zoteroNotes.listId, listId),
          isNotNull(zoteroNotes.pending),
          zoteroNoteOwnedBy(owner),
        ),
      );
    return "discarded";
  });
  if (outcome === "discarded") {
    expireReads({ quests: [questId] });
  }
  return outcome;
}

// Removes the owner's Zotero List passage with its references and
// pending changes, leaving Zotero as it is. "missing" when there was none.
async function removeZoteroPassage(
  owner: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<"removed" | "missing"> {
  const outcome = await writeTransaction("removeZoteroPassage", async (tx) => {
    // A paragraph save that cites one of the list's references holds the
    // quest, so it finishes before the references go.
    if ((await lockOwnedGrimoire(tx, owner, questId)) === "missing") {
      return "missing";
    }
    const removed = await tx
      .delete(passages)
      .where(
        and(
          eq(passages.id, listId),
          eq(passages.questId, questId),
          eq(passages.type, "zotero-collection"),
          passageOwnedBy(owner),
        ),
      )
      .returning({ id: passages.id });
    if (removed.length === 0) {
      return "missing";
    }
    return "removed";
  });
  if (outcome === "removed") {
    expireReads({ quests: [questId] });
  }
  return outcome;
}

export { discardZoteroChanges, insertZoteroPassage, removeZoteroPassage };
