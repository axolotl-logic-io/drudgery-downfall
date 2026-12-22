// The database's half of a sync of a Zotero List passage. The sync
// (src/server/zotero/zotero-sync.ts) talks to Zotero between beginZoteroSync
// and finishZoteroSync, outside any transaction.

import { and, eq, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import {
  type SyncResult,
  UNAVAILABLE,
  WORKS_CITED_ENTRY,
} from "@/domain/zotero/zotero.ts";
import { findPassageNameConflict } from "@/server/db/features/passages/passage-name-reads.ts";
import { applyNotes } from "@/server/db/features/zotero/zotero-sync-notes.ts";
import { applyReferences } from "@/server/db/features/zotero/zotero-sync-references.ts";
import {
  type StartNote,
  type SyncEnd,
  type SyncStart,
  UNANSWERED,
} from "@/server/db/features/zotero/zotero-sync-state.ts";
import {
  orUndefined,
  passageNameOf,
} from "@/server/db/features/zotero/zotero-values.ts";
import {
  lockOwnedGrimoire,
  lockOwnedZoteroPassage,
} from "@/server/db/features/zotero/zotero-write-locks.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import {
  passageOwnedBy,
  zoteroNoteOwnedBy,
  zoteroPassageOwnedBy,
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
import { plainText } from "@/shared/text/zotero/works-cited.ts";

// How long a sync may hold its list before another may start: longer than
// a sync should take, so that one that never finished doesn't keep it.
const SYNC_HOLD: ReturnType<typeof sql> = sql`interval '5 minutes'`;

// Capture both sets of revisions in one statement while the sync holds its
// list. tried holds the edit counts of the notes that earlier syncs tried to
// add, by row id.
async function syncRevisions(
  tx: Transaction,
  owner: UserId,
  listId: PassageId,
  tried: Readonly<Record<string, number>>,
): Promise<Pick<SyncStart, "references" | "notes">> {
  const rows = await tx
    .select({
      kind: sql<"reference" | "note">`'reference'::text`,
      id: zoteroReferences.id,
      itemKey: zoteroReferences.itemKey,
      position: zoteroReferences.position,
      revision: zoteroReferences.markRevision,
      entry: zoteroReferences.entry,
      mark: zoteroReferences.pending,
      noteKey: sql<string | null>`null::text`,
      noteVersion: sql<number | null>`null::integer`,
      noteText: sql<string | null>`null::text`,
    })
    .from(zoteroReferences)
    .where(
      and(eq(zoteroReferences.listId, listId), zoteroReferenceOwnedBy(owner)),
    )
    .unionAll(
      tx
        .select({
          kind: sql<"reference" | "note">`'note'::text`,
          id: zoteroNotes.id,
          itemKey: zoteroNotes.itemKey,
          position: zoteroNotes.position,
          revision: zoteroNotes.revision,
          entry: sql`null::jsonb`,
          mark: sql<boolean | null>`null::boolean`,
          noteKey: zoteroNotes.noteKey,
          noteVersion: zoteroNotes.version,
          noteText: zoteroNotes.pending,
        })
        .from(zoteroNotes)
        .where(and(eq(zoteroNotes.listId, listId), zoteroNoteOwnedBy(owner))),
    )
    // Send pending checkmarks in Works Cited order.
    .orderBy(zoteroReferences.position, zoteroReferences.id);
  const references: SyncStart["references"][number][] = [];
  const notes: StartNote[] = [];
  for (const row of rows) {
    if (row.kind === "reference") {
      references.push({
        id: row.id,
        itemKey: row.itemKey,
        entry: WORKS_CITED_ENTRY.parse(row.entry),
        pending: orUndefined(row.mark),
        markRevision: row.revision,
      });
    } else {
      notes.push({
        id: row.id,
        itemKey: row.itemKey,
        noteKey: orUndefined(row.noteKey),
        version: orUndefined(row.noteVersion),
        pending: orUndefined(row.noteText),
        revision: row.revision,
        tried: tried[row.id],
      });
    }
  }
  return { references, notes };
}

// Holds the owner's list for a sync and answers what the sync starts from;
// "already-syncing" while another sync holds it.
function beginZoteroSync(
  owner: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<SyncStart | "missing" | "already-syncing"> {
  return writeTransaction("beginZoteroSync", async (tx) => {
    const its = and(
      eq(zoteroPassages.listId, listId),
      eq(zoteroPassages.questId, questId),
      zoteroPassageOwnedBy(owner),
    );
    const [held] = await tx
      .update(zoteroPassages)
      .set({ syncStartedAt: databaseInstant() })
      .where(
        and(
          its,
          sql`(${zoteroPassages.syncStartedAt} is null or ${zoteroPassages.syncStartedAt} < ${databaseInstant()} - ${SYNC_HOLD})`,
        ),
      )
      .returning({
        heldSince: zoteroPassages.syncStartedAt,
        zoteroUserId: zoteroPassages.zoteroUserId,
        collectionKey: zoteroPassages.collectionKey,
        checkmarkTag: zoteroPassages.checkmarkTag,
        lastSync: zoteroPassages.lastSync,
      });
    if (held === undefined) {
      const [busy] = await tx
        .select({ listId: zoteroPassages.listId })
        .from(zoteroPassages)
        .where(its);
      if (busy === undefined) {
        return "missing";
      }
      return "already-syncing";
    }
    const { tried } = UNANSWERED.parse(held.lastSync);
    return {
      questId,
      listId,
      heldSince: held.heldSince,
      zoteroUserId: held.zoteroUserId,
      collectionKey: held.collectionKey,
      checkmarkTag: orUndefined(held.checkmarkTag),
      ...(await syncRevisions(tx, owner, listId, tried)),
    };
  });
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
  const { questId, listId } = start;
  const outcome = await writeTransaction("finishZoteroSync", async (tx) => {
    if (
      end.kind === "synced" &&
      (await lockOwnedGrimoire(tx, owner, questId)) === "missing"
    ) {
      return "finished";
    }
    // Lock the list before its references, as a move does.
    const zotero = await lockOwnedZoteroPassage(tx, owner, questId, listId);
    if (zotero === undefined) {
      return "finished";
    }
    if (zotero.syncStartedAt?.getTime() !== start.heldSince?.getTime()) {
      return "overtaken";
    }
    let waiting = await applyReferences(
      tx,
      owner,
      { start, reordered: zotero.reordered },
      end,
    );
    // Member edits also lock the reference before touching its notes.
    waiting += await applyNotes(tx, owner, start, end);
    const lastSync = {
      ...syncResult(start, end, waiting),
      tried: Object.fromEntries(end.tried),
    };
    await tx
      .update(zoteroPassages)
      .set({ ...listChange(start, end), lastSync })
      .where(
        and(eq(zoteroPassages.listId, listId), zoteroPassageOwnedBy(owner)),
      );
    if (end.kind === "synced" && !zotero.customName) {
      const name = passageNameOf(end.collectionName);
      if (
        (await findPassageNameConflict(tx, questId, name, listId)) === undefined
      ) {
        await tx
          .update(passages)
          .set({ name })
          .where(and(eq(passages.id, listId), passageOwnedBy(owner)));
      }
    }
    return "finished";
  });
  expireReads({ quests: [questId] });
  return outcome;
}

export { beginZoteroSync, finishZoteroSync };
