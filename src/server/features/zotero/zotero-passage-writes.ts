// Adding a Zotero List passage to its owner's grimoire with the references it
// imported, and removing it. Everyone a grimoire is open to may read its Zotero
// List passages and change their references; the rest is its owner's
// (src/server/shared/db/owner-scope.ts).

import { and, eq, sql } from "drizzle-orm";
import type {
  PassageId,
  PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  type NameConflict,
  nameConflict,
} from "@/server/features/passages/passage-names.ts";
import type { ZoteroItem } from "@/server/features/zotero/api/zotero-library.ts";
import type { FoundCollection } from "@/server/features/zotero/zotero-sync-writes.ts";
import { referenceParts } from "@/server/features/zotero/zotero-synced-rows.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import { lockOwnedGrimoire } from "@/server/features/zotero/zotero-write-locks.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { passageOwnedBy } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

interface ImportedCollection extends FoundCollection {
  readonly items: readonly ZoteroItem[];
  readonly zoteroUserId: string;
  readonly collectionKey: string;
  readonly checkable: boolean;
}

// How adding a passage went: "missing" when the grimoire isn't the owner's.
type AddedPassage =
  | { readonly kind: "added"; readonly id: PassageId }
  | { readonly kind: "missing" }
  | PassageNameConflict;

// Adds the passage with what it imported, once tx holds the grimoire, which
// every change of a passage's name or place locks.
async function addPassage(
  tx: Transaction,
  owner: UserId,
  grimoireId: GrimoireId,
  { items, syncedAt, ...source }: ImportedCollection,
): Promise<AddedPassage> {
  const locked = await lockOwnedGrimoire(
    tx,
    owner,
    grimoireId,
    "no key update",
  );
  if (locked === "missing") {
    return { kind: "missing" };
  }
  const name = passageNameOf(source.collectionName);
  const { rows } = await tx.execute<
    { id: PassageId; conflict: null } | { id: null; conflict: NameConflict }
  >(sql`
    with conflict as ${nameConflict(tx, grimoireId, name)},
    passage as (
      insert into passages (grimoire_id, name, type, position, pinned_position)
      select ${grimoireId}::uuid, ${name}, 'zotero-collection',
        coalesce(last.position + 1, 0),
        case when last.position is null then 0 end
      from (
        select max(position) as position from passages
        where grimoire_id = ${grimoireId}::uuid
      ) last
      where not exists (select from conflict)
      returning id, grimoire_id, false as reordered
    ),
    zotero as (
      insert into zotero_passages (
        passage_id, grimoire_id, zotero_user_id, collection_key, collection_name,
        checkable, synced_at, items_version
      )
      select id, grimoire_id, ${source.zoteroUserId}, ${source.collectionKey},
        ${source.collectionName}, ${source.checkable},
        ${syncedAt.toISOString()}::timestamptz, ${source.itemsVersion}
      from passage
    ),
    ${sql.join(referenceParts(owner, items), sql.raw(", "))}
    select (select id from passage) as id,
      (select to_json(conflict) from conflict) as conflict
  `);
  const [row] = rows;
  if (row === undefined) {
    throw new Error("Inserting a passage returned no row");
  }
  if (row.conflict !== null) {
    return { kind: "name-taken", ...row.conflict };
  }
  return { kind: "added", id: row.id };
}

// Adds a Zotero List passage at the end of the owner's grimoire, holding the
// items in their order, as one successful import.
async function insertZoteroPassage(
  owner: UserId,
  grimoireId: GrimoireId,
  imported: ImportedCollection,
): Promise<AddedPassage> {
  const outcome = await writeTransaction("insertZoteroPassage", (tx) =>
    addPassage(tx, owner, grimoireId, imported),
  );
  // When the grimoire is missing, the owner's reads stay: setup still holds the
  // collection they chose.
  if (outcome.kind === "added") {
    expireReads({ grimoires: [grimoireId] });
  }
  return outcome;
}

// Removes the owner's Zotero List passage with its references. "missing"
// when there was none.
async function removeZoteroPassage(
  owner: UserId,
  grimoireId: GrimoireId,
  passageId: PassageId,
): Promise<"removed" | "missing"> {
  const outcome = await writeTransaction("removeZoteroPassage", async (tx) => {
    // A paragraph save that cites one of the passage's references holds the
    // grimoire, so it finishes before the references go.
    const locked = await lockOwnedGrimoire(tx, owner, grimoireId, "update");
    if (locked === "missing") {
      return "missing";
    }
    const removed = await tx
      .delete(passages)
      .where(
        and(
          eq(passages.id, passageId),
          eq(passages.grimoireId, grimoireId),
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
    expireReads({ grimoires: [grimoireId] });
  } else {
    // The owner's page is out of date, so their reads expire to show what is
    // there now.
    expireReads({ accounts: [owner] });
  }
  return outcome;
}

export type { AddedPassage };
export { insertZoteroPassage, removeZoteroPassage };
