// Adding a Zotero List passage to its owner's quest with the references and
// notes it imported, dropping the changes that wait in it, and removing it.
// The other writes are beside this one: zotero-settings-writes.ts,
// zotero-reference-writes.ts, zotero-note-writes.ts and
// zotero-sync-writes.ts. Everyone a quest is open to may read its Zotero
// List passages, mark their references and write notes on them; the rest is
// its owner's (src/server/shared/db/owner-scope.ts).

import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";
import {
  PASSAGE_ID,
  type PassageId,
  type PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import type { SyncResult } from "@/domain/features/zotero/zotero.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { ZoteroNote } from "@/server/features/zotero/api/zotero-library-notes.ts";
import {
  type NameConflict,
  nameConflict,
} from "@/server/features/zotero/zotero-passage-names.ts";
import {
  noteParts,
  referenceParts,
} from "@/server/features/zotero/zotero-synced-rows.ts";
import {
  positionNotes,
  readNoteValues,
  referenceValues,
  type SyncedReference,
} from "@/server/features/zotero/zotero-synced-values.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import {
  lockingOwnedGrimoire,
  lockOwnedGrimoire,
  lockOwnedZoteroPassage,
} from "@/server/features/zotero/zotero-write-locks.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  passageOwnedBy,
  zoteroNoteOwnedBy,
  zoteroReferenceOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import {
  zoteroNotes,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

interface ImportSource {
  readonly zoteroUserId: string;
  readonly collectionKey: string;
  readonly collectionName: string;
  readonly checkmarkTag: string | undefined;
}

interface ImportedItems {
  readonly items: readonly SyncedReference[];
  readonly notes: readonly ZoteroNote[];
  readonly syncedAt: Date;
}

// Adds the list with what it imported, in one statement. Undefined when
// another list took its place or its name while the statement waited for the
// quest: tx holds the quest from then on, so the next try sees that list.
async function addPassage(
  tx: Transaction,
  { owner, questId }: { readonly owner: UserId; readonly questId: GrimoireId },
  source: ImportSource,
  { items, notes, syncedAt }: ImportedItems,
): Promise<PassageId | PassageNameConflict | "missing" | undefined> {
  const name = passageNameOf(source.collectionName);
  const tag = source.checkmarkTag ?? null;
  const at = syncedAt.toISOString();
  const result: SyncResult = {
    kind: "synced",
    at,
    sent: 0,
    notesSent: 0,
    skipped: [],
    waiting: 0,
  };
  const notesByItem = positionNotes(
    notes.map(readNoteValues),
    new Set(items.map(({ key }) => key)),
  );
  const contents = [
    ...referenceParts(owner, referenceValues(items)),
    ...noteParts(owner, notesByItem),
  ];
  const { rows } = await tx.execute<{
    id: string | null;
    conflict: NameConflict | null;
  }>(sql`
    with quest as ${lockingOwnedGrimoire(tx, owner, questId)},
    conflict as ${nameConflict(tx, questId, name)},
    list as (
      insert into lists (quest_id, name, type, position, pinned_position)
      select quest.id, ${name}, 'zotero-collection',
        coalesce(last.position + 1, 0),
        case when last.position is null then 0 end
      from quest, lateral (
        select max(position) as position from lists where quest_id = quest.id
      ) last
      where not exists (select from conflict)
      on conflict do nothing
      returning id, quest_id
    ),
    zotero as (
      insert into zotero_lists (
        list_id, quest_id, zotero_user_id, collection_key, collection_name,
        checkmark_tag, tag_read, synced_at, last_sync
      )
      select id, quest_id, ${source.zoteroUserId}, ${source.collectionKey},
        ${source.collectionName}, ${tag}, ${tag}, ${at}::timestamptz,
        ${JSON.stringify(result)}::jsonb
      from list
    ),
    ${sql.join(contents, sql.raw(", "))}
    select (select id from list) as id,
      (select to_json(conflict) from conflict) as conflict
    from quest
  `);
  const [row] = rows;
  if (row === undefined) {
    return "missing";
  }
  if (row.conflict !== null) {
    return { kind: "name-taken", ...row.conflict };
  }
  if (row.id === null) {
    return undefined;
  }
  return PASSAGE_ID.parse(row.id);
}

// Adds a Zotero List passage at the end of the owner's quest, holding
// the items in their order with their notes, as one successful import.
// "missing" when the quest isn't the owner's.
async function insertZoteroPassage(
  owner: UserId,
  questId: GrimoireId,
  source: ImportSource,
  imported: ImportedItems,
): Promise<PassageId | PassageNameConflict | "missing"> {
  const created = await writeTransaction("insertZoteroPassage", async (tx) => {
    const added =
      (await addPassage(tx, { owner, questId }, source, imported)) ??
      (await addPassage(tx, { owner, questId }, source, imported));
    if (added === undefined) {
      throw new Error("Inserting a list returned no list");
    }
    return added;
  });
  if (typeof created === "string" && created !== "missing") {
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
    // A member's edit holds a reference before it changes the reference's
    // notes. The notes wait for the count of the marks here, so this write
    // takes its rows in the same order. Each note is in one part only: when
    // two parts change one row, Postgres runs just one of them.
    const marks = tx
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
      )
      .returning({ id: zoteroReferences.id });
    const isNoteOfList = and(
      eq(zoteroNotes.listId, listId),
      zoteroNoteOwnedBy(owner),
      sql`(select count(*) from marks) >= 0`,
    );
    const added = tx
      .delete(zoteroNotes)
      .where(and(isNoteOfList, isNull(zoteroNotes.noteKey)));
    const edited = tx
      .update(zoteroNotes)
      .set({
        pending: null,
        revision: sql`${zoteroNotes.revision} + 1`,
      })
      .where(
        and(
          isNoteOfList,
          isNotNull(zoteroNotes.noteKey),
          isNotNull(zoteroNotes.pending),
        ),
      );
    await tx.execute(
      sql`with marks as ${marks}, added as ${added}, edited as ${edited} select 1`,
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
