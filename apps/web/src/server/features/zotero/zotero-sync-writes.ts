// How a sync of a Zotero List passage ends. The sync
// (src/server/features/zotero/zotero-sync.ts) talks to Zotero between
// beginZoteroSync (zotero-sync-begin.ts) and finishZoteroSync, outside any
// transaction.

import { and, eq, notExists, notInArray, type SQL, sql } from "drizzle-orm";
import {
  type SyncResult,
  UNAVAILABLE,
} from "@/domain/features/zotero/zotero.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { nameConflict } from "@/server/features/zotero/zotero-passage-names.ts";
import {
  type LockedPassage,
  lockPassageContents,
} from "@/server/features/zotero/zotero-sync-locks.ts";
import {
  mergeNotes,
  type NoteChanges,
} from "@/server/features/zotero/zotero-sync-notes.ts";
import {
  mergeReferences,
  type ReferenceChanges,
} from "@/server/features/zotero/zotero-sync-references.ts";
import type {
  SyncEnd,
  SyncStart,
} from "@/server/features/zotero/zotero-sync-state.ts";
import {
  noteParts,
  referenceParts,
} from "@/server/features/zotero/zotero-synced-rows.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  passageOwnedBy,
  zoteroNoteOwnedBy,
  zoteroPassageOwnedBy,
  zoteroReferenceOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import {
  zoteroNotes,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { plainText } from "@/util/features/zotero/entry-text.ts";

// One sync's write to its list, inside tx.
interface SyncWrite {
  readonly tx: Transaction;
  readonly owner: UserId;
  readonly start: SyncStart;
  readonly end: SyncEnd;
}

function skippedEntries(
  start: SyncStart,
  skipped: ReadonlySet<string>,
): { key: string; text: string }[] {
  return start.references
    .filter(({ itemKey }) => skipped.has(itemKey))
    .map(({ itemKey, entry }) => ({ key: itemKey, text: plainText(entry) }));
}

// The list's own changes once the sync is over, but for its result.
function listChange(
  start: SyncStart,
  end: SyncEnd,
): Partial<typeof zoteroPassages.$inferInsert> {
  if (end.kind === "synced") {
    return {
      syncStartedAt: null,
      collectionName: end.collectionName,
      tagRead: start.checkmarkTag ?? null,
      syncedAt: end.syncedAt,
      unavailable: null,
    };
  }
  const unavailable = UNAVAILABLE.safeParse(end.problem).data;
  if (unavailable === undefined && end.reached) {
    return { syncStartedAt: null, unavailable: null };
  }
  return { syncStartedAt: null, unavailable };
}

function syncResult(
  start: SyncStart,
  end: SyncEnd,
  waiting: number,
): SyncResult {
  const sent = {
    sent: end.confirmed.size,
    notesSent: end.notesSent.size,
    skipped: skippedEntries(start, end.skipped),
    waiting,
  };
  if (end.kind === "synced") {
    return { ...sent, kind: "synced", at: end.syncedAt.toISOString() };
  }
  return {
    ...sent,
    kind: "failed",
    at: end.clock().toISOString(),
    problem: end.problem,
  };
}

// The parts that save the references. The citations take their new text from
// the items, because no part sees what another one writes.
function savedReferences(
  { tx, owner, start }: SyncWrite,
  changes: ReferenceChanges,
): SQL[] {
  const inList = and(
    eq(zoteroReferences.listId, start.listId),
    zoteroReferenceOwnedBy(owner),
  );
  if (changes.kind === "settled") {
    const settled = tx
      .update(zoteroReferences)
      .set({ checked: sql`mark.checked`, pending: sql`mark.pending` })
      .from(
        sql`jsonb_to_recordset(${JSON.stringify(changes.marks)}::jsonb)
          as mark ("itemKey" text, checked boolean, pending boolean)`,
      )
      .where(and(inList, sql`${zoteroReferences.itemKey} = mark."itemKey"`));
    return [sql`settled as ${settled}`];
  }
  const removed = tx
    .delete(zoteroReferences)
    .where(
      and(
        inList,
        notInArray(zoteroReferences.itemKey, sql`(select "itemKey" from item)`),
      ),
    );
  const cited = tx
    .update(essayCitations)
    .set({
      defaultText: sql`coalesce(item."defaultCitationText", ${essayCitations.defaultText})`,
      worksCited: sql`item.entry`,
      referenceHref: sql`item.href`,
    })
    .from(zoteroReferences)
    .innerJoin(sql`item`, sql`item."itemKey" = ${zoteroReferences.itemKey}`)
    .where(and(inList, eq(essayCitations.referenceId, zoteroReferences.id)));
  return [
    ...referenceParts(owner, changes.values),
    sql`removed_references as ${removed}`,
    sql`cited as ${cited}`,
  ];
}

// The parts that save the notes. A note that someone added while the
// statement before this one waited for the references is in late_notes: the
// merge didn't see it. It waits like any other new note, unless its item
// left the collection.
function savedNotes(
  { tx, owner, start, end }: SyncWrite,
  seen: LockedPassage["notes"],
  { dropped, written, isComplete }: NoteChanges,
): SQL[] {
  const seenIds = sql`${sql.param(seen.map(({ id }) => id))}::uuid[]`;
  let isOnLostItem = sql`false`;
  if (end.kind === "synced" && isComplete) {
    isOnLostItem = sql`${zoteroNotes.itemKey} not in (select "itemKey" from item)`;
  }
  const inList = and(
    eq(zoteroNotes.listId, start.listId),
    zoteroNoteOwnedBy(owner),
  );
  const isLate = sql`${zoteroNotes.id} <> all(${seenIds})`;
  const removed = tx
    .delete(zoteroNotes)
    .where(
      and(
        inList,
        sql`(${zoteroNotes.id} = any(${sql.param(dropped)}::uuid[]) or (${isLate} and ${isOnLostItem}))`,
      ),
    )
    .returning({ id: zoteroNotes.id });
  const late = tx
    .select({ id: zoteroNotes.id })
    .from(zoteroNotes)
    .where(and(inList, isLate, sql`not ${isOnLostItem}`));
  return [
    sql`removed_notes as ${removed}`,
    sql`late_notes as ${late}`,
    ...noteParts(owner, written, "removed_notes"),
  ];
}

// The parts that save the list's own state and, while it follows its
// collection's name, its name when no other list has it.
function savedPassage(
  { tx, owner, start, end }: SyncWrite,
  waiting: number,
  hasCustomName: boolean,
): SQL[] {
  const lastSync = JSON.stringify({
    ...syncResult(start, end, waiting),
    tried: Object.fromEntries(end.tried),
  });
  const zotero = tx
    .update(zoteroPassages)
    .set({
      ...listChange(start, end),
      lastSync: sql`jsonb_set(${lastSync}::jsonb, '{waiting}', to_jsonb(${waiting}::bigint + (select count(*) from late_notes)))`,
    })
    .where(
      and(eq(zoteroPassages.listId, start.listId), zoteroPassageOwnedBy(owner)),
    );
  if (end.kind === "failed" || hasCustomName) {
    return [sql`zotero as ${zotero}`];
  }
  const name = passageNameOf(end.collectionName);
  const conflict = nameConflict(tx, start.questId, name, start.listId);
  const renamed = tx
    .update(passages)
    .set({ name })
    .where(
      and(
        eq(passages.id, start.listId),
        passageOwnedBy(owner),
        notExists(conflict),
      ),
    );
  return [sql`zotero as ${zotero}`, sql`renamed as ${renamed}`];
}

// Saves what the sync found and did, and lets the list go for the next
// sync. A successful sync replaces the references with the items: in Works
// Cited order, or once someone reordered the list, in the list's order
// with new items at the end. It keeps only pending changes marked while it
// ran that differ from the new checkmarks. A failed one keeps the
// references, records the changes Zotero confirmed, and leaves the rest
// pending. Nothing changes when the list went while the sync ran, or when
// the sync took so long that another one took the list over: "overtaken".
async function finishZoteroSync(
  owner: UserId,
  start: SyncStart,
  end: SyncEnd,
): Promise<"finished" | "overtaken"> {
  const outcome = await writeTransaction("finishZoteroSync", async (tx) => {
    const locked = await lockPassageContents(tx, owner, start, end.kind);
    if (locked === undefined) {
      return "finished";
    }
    if (locked.syncStartedAt?.getTime() !== start.heldSince?.getTime()) {
      return "overtaken";
    }
    const write = { tx, owner, start, end };
    const references = mergeReferences(start, end, locked);
    const notes = mergeNotes(start, end, locked.notes);
    const list = tx
      .select({
        id: sql`${zoteroPassages.listId}`.as("id"),
        questId: zoteroPassages.questId,
      })
      .from(zoteroPassages)
      .where(
        and(
          eq(zoteroPassages.listId, start.listId),
          zoteroPassageOwnedBy(owner),
        ),
      );
    const parts = [
      sql`list as ${list}`,
      ...savedReferences(write, references),
      ...savedNotes(write, locked.notes, notes),
      ...savedPassage(
        write,
        references.waiting + notes.waiting,
        locked.customName,
      ),
    ];
    await tx.execute(sql`with ${sql.join(parts, sql.raw(", "))} select 1`);
    return "finished";
  });
  expireReads({ quests: [start.questId] });
  return outcome;
}

export { finishZoteroSync };
