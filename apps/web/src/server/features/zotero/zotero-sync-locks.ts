// What finishing a sync locks and reads first: the quest, the list, its
// references and its notes.

import { and, eq, type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import type { UserId } from "@/domain/shared/ids.ts";
import type {
  SyncEnd,
  SyncStart,
} from "@/server/features/zotero/zotero-sync-state.ts";
import { lockingOwnedGrimoire } from "@/server/features/zotero/zotero-write-locks.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { namedColumns } from "@/server/shared/db/json-columns.ts";
import { jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  zoteroNoteOwnedBy,
  zoteroPassageOwnedBy,
  zoteroReferenceOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import {
  zoteroNotes,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";

const LOCKED_REFERENCE = z.object({
  id: z.string(),
  itemKey: z.string(),
  position: z.number(),
  checked: z.boolean().nullable(),
  pending: z.boolean().nullable(),
  markRevision: z.number(),
});

const LOCKED_NOTE = z.object({
  id: z.string(),
  itemKey: z.string(),
  noteKey: z.string().nullable(),
  version: z.number().nullable(),
  position: z.number(),
  text: z.string(),
  plain: z.boolean(),
  pending: z.string().nullable(),
  revision: z.number(),
  writtenBy: z.string().nullable(),
});

type LockedReference = z.infer<typeof LOCKED_REFERENCE>;
type LockedNote = z.infer<typeof LOCKED_NOTE>;

interface LockedPassage {
  readonly reordered: boolean;
  readonly customName: boolean;
  readonly syncStartedAt: Date | null;
  // In the list's order.
  readonly references: readonly LockedReference[];
  readonly notes: readonly LockedNote[];
}

function byPlace(one: LockedReference, other: LockedReference): number {
  if (one.position !== other.position) {
    return one.position - other.position;
  }
  if (one.id < other.id) {
    return -1;
  }
  return 1;
}

// Locks the owner's quest when the sync may rename its list, then the list,
// its references and its notes, and reads them. Undefined when the list or
// its quest went.
//
// A move locks the list before its references, and a member's edit locks a
// reference before its notes, so this takes them in that order too. When it
// waits, it reads the locked rows as they are after the wait, but a note
// that someone added meanwhile is missing: the next statement finds it.
async function lockPassageContents(
  tx: Transaction,
  owner: UserId,
  { questId, listId }: SyncStart,
  kind: SyncEnd["kind"],
): Promise<LockedPassage | undefined> {
  let isQuestHeld: SQL | undefined;
  if (kind === "synced") {
    const quest = lockingOwnedGrimoire(tx, owner, questId);
    isQuestHeld = sql`${zoteroPassages.questId} = any(array${quest})`;
  }
  const list = tx.$with("list").as(
    tx
      .select({
        id: zoteroPassages.listId,
        reordered: zoteroPassages.reordered,
        customName: zoteroPassages.customName,
        syncStartedAt: zoteroPassages.syncStartedAt,
      })
      .from(zoteroPassages)
      .where(
        and(
          eq(zoteroPassages.listId, listId),
          eq(zoteroPassages.questId, questId),
          isQuestHeld,
          zoteroPassageOwnedBy(owner),
        ),
      )
      .for("no key update"),
  );
  const reference = tx.$with("reference").as(
    tx
      .select(
        namedColumns({
          id: zoteroReferences.id,
          itemKey: zoteroReferences.itemKey,
          position: zoteroReferences.position,
          checked: zoteroReferences.checked,
          pending: zoteroReferences.pending,
          markRevision: zoteroReferences.markRevision,
        }),
      )
      .from(zoteroReferences)
      .where(
        and(
          sql`${zoteroReferences.listId} = any(array(select list_id from list))`,
          zoteroReferenceOwnedBy(owner),
        ),
      )
      .for("update"),
  );
  const note = tx.$with("note").as(
    tx
      .select(
        namedColumns({
          id: zoteroNotes.id,
          itemKey: zoteroNotes.itemKey,
          noteKey: zoteroNotes.noteKey,
          version: zoteroNotes.version,
          position: zoteroNotes.position,
          text: zoteroNotes.text,
          plain: zoteroNotes.plain,
          pending: zoteroNotes.pending,
          revision: zoteroNotes.revision,
          writtenBy: zoteroNotes.writtenBy,
        }),
      )
      .from(zoteroNotes)
      .where(
        and(
          sql`${zoteroNotes.listId} = any(array(select list_id from list))`,
          sql`(select count(*) from reference) >= 0`,
          zoteroNoteOwnedBy(owner),
        ),
      )
      .for("update"),
  );
  const [row] = await tx
    .with(list, reference, note)
    .select({
      reordered: list.reordered,
      customName: list.customName,
      syncStartedAt: list.syncStartedAt,
      references: jsonRows(sql`reference`),
      notes: jsonRows(sql`note`),
    })
    .from(list);
  if (row === undefined) {
    return undefined;
  }
  return {
    ...row,
    references: z.array(LOCKED_REFERENCE).parse(row.references).sort(byPlace),
    notes: z.array(LOCKED_NOTE).parse(row.notes),
  };
}

export type { LockedNote, LockedPassage, LockedReference };
export { lockPassageContents };
