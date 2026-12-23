// What a sync of a Zotero List passage writes: it holds the list, then saves
// what it found or why it failed. Between the two, the sync
// (src/server/features/zotero/zotero-sync.ts) reads Zotero outside any
// transaction.

import { and, eq, notExists, notInArray, type SQL, sql } from "drizzle-orm";
import {
  type SyncProblem,
  UNAVAILABLE,
} from "@/domain/features/zotero/zotero.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { ZoteroItem } from "@/server/features/zotero/api/zotero-library.ts";
import { nameConflict } from "@/server/features/zotero/zotero-passage-names.ts";
import {
  SEALED_CONNECTION_FIELDS,
  type SealedConnection,
} from "@/server/features/zotero/zotero-sealed-keys.ts";
import { referenceParts } from "@/server/features/zotero/zotero-synced-rows.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import {
  lockOwnedZoteroPassage,
  type PassageAddress,
} from "@/server/features/zotero/zotero-write-locks.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import {
  passageOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOwnedBy,
  zoteroReferenceOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { essayCitations } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import {
  zoteroConnections,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

// How long a sync may hold its list before another may start: longer than
// a sync should take, so that one that never finished doesn't keep it.
const SYNC_HOLD: SQL = sql`interval '5 minutes'`;

const HELD_PASSAGE_FIELDS = {
  // When this sync took hold of it. Another time there means that another
  // sync took the list over.
  heldSince: sql<string>`${zoteroPassages.syncStartedAt}::text`,
  zoteroUserId: zoteroPassages.zoteroUserId,
  collectionKey: zoteroPassages.collectionKey,
} as const;

// A list that a sync holds, with what the sync reads Zotero with.
interface HeldPassage extends PassageAddress, Row<typeof HELD_PASSAGE_FIELDS> {
  readonly connection: SealedConnection | undefined;
}

// A collection as a sync or an import read it, with its items in Works
// Cited order.
interface FoundCollection {
  readonly collectionName: string;
  readonly items: readonly ZoteroItem[];
  readonly syncedAt: Date;
}

// Holds the owner's list for a sync; "already-syncing" while another sync
// holds it.
function beginZoteroSync(
  owner: UserId,
  { questId, listId }: PassageAddress,
): Promise<HeldPassage | "missing" | "already-syncing"> {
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
      .returning(HELD_PASSAGE_FIELDS);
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
    const [connection] = await tx
      .select(SEALED_CONNECTION_FIELDS)
      .from(zoteroConnections)
      .where(zoteroConnectionOwnedBy(owner));
    return { questId, listId, ...held, connection };
  });
}

// Lets the list go after a failed sync, unless another sync took it over.
// The references stay as they were.
async function failZoteroSync(
  owner: UserId,
  { questId, listId, heldSince }: HeldPassage,
  problem: SyncProblem,
  at: Date,
): Promise<void> {
  await writeTransaction("failZoteroSync", (tx) =>
    tx
      .update(zoteroPassages)
      .set({
        syncStartedAt: null,
        // A problem that says nothing of the collection leaves this as it was.
        unavailable: UNAVAILABLE.safeParse(problem).data,
        lastSync: { kind: "failed", at: at.toISOString(), problem },
      })
      .where(
        and(
          eq(zoteroPassages.listId, listId),
          sql`${zoteroPassages.syncStartedAt} = ${heldSince}::timestamptz`,
          zoteroPassageOwnedBy(owner),
        ),
      ),
  );
  expireReads({ quests: [questId] });
}

// The parts that make the list's references the collection's items, and
// bring the citations of those references up to date. The citations take
// their text from the items, because no part sees what another one writes.
function savedReferences(
  tx: Transaction,
  owner: UserId,
  { listId }: HeldPassage,
  items: readonly ZoteroItem[],
): SQL[] {
  const inList = and(
    eq(zoteroReferences.listId, listId),
    zoteroReferenceOwnedBy(owner),
  );
  const removed = tx
    .delete(zoteroReferences)
    .where(
      and(
        inList,
        notInArray(zoteroReferences.itemKey, sql`(select key from item)`),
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
    .innerJoin(sql`item`, sql`item.key = ${zoteroReferences.itemKey}`)
    .where(and(inList, eq(essayCitations.referenceId, zoteroReferences.id)));
  return [
    ...referenceParts(owner, items),
    sql`removed_references as ${removed}`,
    sql`cited as ${cited}`,
  ];
}

// The part that gives the list its collection's name, when no other list
// has it.
function renamed(
  tx: Transaction,
  owner: UserId,
  { questId, listId }: HeldPassage,
  collectionName: string,
): SQL {
  const name = passageNameOf(collectionName);
  const conflict = nameConflict(tx, questId, name, listId);
  const update = tx
    .update(passages)
    .set({ name })
    .where(
      and(eq(passages.id, listId), passageOwnedBy(owner), notExists(conflict)),
    );
  return sql`renamed as ${update}`;
}

// Saves what the sync found, and lets the list go for the next sync. The
// references become the items: in Works Cited order, or once someone
// reordered the list, in the list's order with new items at the end. Nothing
// changes when the list went while the sync ran, or when the sync took so
// long that another one took the list over: "overtaken".
async function finishZoteroSync(
  owner: UserId,
  held: HeldPassage,
  { collectionName, items, syncedAt }: FoundCollection,
): Promise<"finished" | "overtaken"> {
  const outcome = await writeTransaction("finishZoteroSync", async (tx) => {
    const locked = await lockOwnedZoteroPassage(tx, owner, held);
    if (locked === undefined) {
      return "finished";
    }
    if (locked.heldSince !== held.heldSince) {
      return "overtaken";
    }
    const isList = and(
      eq(zoteroPassages.listId, held.listId),
      zoteroPassageOwnedBy(owner),
    );
    const list = tx
      .select({
        id: sql`${zoteroPassages.listId}`.as("id"),
        questId: zoteroPassages.questId,
        reordered: zoteroPassages.reordered,
      })
      .from(zoteroPassages)
      .where(isList);
    const zotero = tx
      .update(zoteroPassages)
      .set({
        syncStartedAt: null,
        collectionName,
        syncedAt,
        unavailable: null,
        lastSync: { kind: "synced", at: syncedAt.toISOString() },
      })
      .where(isList);
    const parts = [
      sql`list as ${list}`,
      ...savedReferences(tx, owner, held, items),
      sql`zotero as ${zotero}`,
    ];
    if (!locked.customName) {
      parts.push(renamed(tx, owner, held, collectionName));
    }
    await tx.execute(sql`with ${sql.join(parts, sql.raw(", "))} select 1`);
    return "finished";
  });
  expireReads({ quests: [held.questId] });
  return outcome;
}

export type { FoundCollection };
export { beginZoteroSync, failZoteroSync, finishZoteroSync };
