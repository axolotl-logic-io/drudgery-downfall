// How a sync of a Zotero List passage starts: it holds the list, and reads
// what it sends and the connection it sends through.

import { and, eq, type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import { WORKS_CITED_ENTRY } from "@/domain/features/zotero/zotero.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { SEALED_CONNECTION } from "@/server/db/features/zotero/zotero-sealed-keys.ts";
import {
  type SyncStart,
  UNANSWERED,
} from "@/server/db/features/zotero/zotero-sync-state.ts";
import { orUndefined } from "@/server/db/features/zotero/zotero-values.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { databaseInstant } from "@/server/db/shared/database-clock.ts";
import { namedColumns } from "@/server/db/shared/json-columns.ts";
import { jsonRows } from "@/server/db/shared/one-statement.ts";
import {
  zoteroConnectionOwnedBy,
  zoteroNoteOwnedBy,
  zoteroPassageOwnedBy,
  zoteroReferenceOwnedBy,
} from "@/server/db/shared/owner-scope.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import {
  zoteroConnections,
  zoteroNotes,
  zoteroPassages,
  zoteroReferences,
} from "@/server/db/tables/zotero.ts";

// How long a sync may hold its list before another may start: longer than
// a sync should take, so that one that never finished doesn't keep it.
const SYNC_HOLD: SQL = sql`interval '5 minutes'`;

const START_REFERENCES = z.array(
  z.object({
    id: z.string(),
    itemKey: z.string(),
    entry: WORKS_CITED_ENTRY,
    pending: z.boolean().nullable().transform(orUndefined),
    markRevision: z.number(),
  }),
);

const START_NOTES = z.array(
  z.object({
    id: z.string(),
    itemKey: z.string(),
    noteKey: z.string().nullable().transform(orUndefined),
    version: z.number().nullable().transform(orUndefined),
    pending: z.string().nullable().transform(orUndefined),
    revision: z.number(),
  }),
);

// Reads the references, the notes and the connection in one statement while
// the sync holds its list. tried holds the edit counts of the notes that
// earlier syncs tried to add, by row id.
async function readStart(
  tx: Transaction,
  owner: UserId,
  listId: PassageId,
  tried: Readonly<Record<string, number>>,
): Promise<Pick<SyncStart, "references" | "notes" | "connection">> {
  const references = tx
    .select(
      namedColumns({
        id: zoteroReferences.id,
        itemKey: zoteroReferences.itemKey,
        entry: zoteroReferences.entry,
        pending: zoteroReferences.pending,
        markRevision: zoteroReferences.markRevision,
      }),
    )
    .from(zoteroReferences)
    .where(
      and(eq(zoteroReferences.listId, listId), zoteroReferenceOwnedBy(owner)),
    )
    // Send pending checkmarks in the list's order.
    .orderBy(zoteroReferences.position, zoteroReferences.id);
  const notes = tx
    .select(
      namedColumns({
        id: zoteroNotes.id,
        itemKey: zoteroNotes.itemKey,
        noteKey: zoteroNotes.noteKey,
        version: zoteroNotes.version,
        pending: zoteroNotes.pending,
        revision: zoteroNotes.revision,
      }),
    )
    .from(zoteroNotes)
    .where(and(eq(zoteroNotes.listId, listId), zoteroNoteOwnedBy(owner)))
    .orderBy(zoteroNotes.position, zoteroNotes.id);
  const [row] = await tx
    .select({
      references: jsonRows(references),
      notes: jsonRows(notes),
      connection: SEALED_CONNECTION,
    })
    .from(zoteroPassages)
    .leftJoin(zoteroConnections, zoteroConnectionOwnedBy(owner))
    .where(and(eq(zoteroPassages.listId, listId), zoteroPassageOwnedBy(owner)));
  if (row === undefined) {
    throw new Error("The list that a sync holds is gone");
  }
  return {
    references: START_REFERENCES.parse(row.references),
    notes: START_NOTES.parse(row.notes).map((note) => ({
      ...note,
      tried: tried[note.id],
    })),
    connection: row.connection ?? undefined,
  };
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
      ...(await readStart(tx, owner, listId, tried)),
    };
  });
}

export { beginZoteroSync };
