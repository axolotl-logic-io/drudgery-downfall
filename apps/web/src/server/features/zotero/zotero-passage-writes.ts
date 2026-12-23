// Adding a Zotero List passage to its owner's quest with the references it
// imported, and removing it. The other writes are beside this one:
// zotero-settings-writes.ts, zotero-reference-writes.ts,
// zotero-reference-moves.ts and zotero-sync-writes.ts. Everyone a quest is
// open to may read its Zotero List passages and change their references; the
// rest is its owner's (src/server/shared/db/owner-scope.ts).

import { and, eq, sql } from "drizzle-orm";
import type {
  PassageId,
  PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import type { SyncResult } from "@/domain/features/zotero/zotero.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  type NameConflict,
  nameConflict,
} from "@/server/features/zotero/zotero-passage-names.ts";
import type { FoundCollection } from "@/server/features/zotero/zotero-sync-writes.ts";
import { referenceParts } from "@/server/features/zotero/zotero-synced-rows.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import {
  lockingOwnedGrimoire,
  lockOwnedGrimoire,
} from "@/server/features/zotero/zotero-write-locks.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { passageOwnedBy } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

interface ImportedCollection extends FoundCollection {
  readonly zoteroUserId: string;
  readonly collectionKey: string;
  readonly checkable: boolean;
}

// Adds the list with what it imported, in one statement. Undefined when
// another list took its place or its name while the statement waited for the
// quest: tx holds the quest from then on, so the next try sees that list.
async function addPassage(
  tx: Transaction,
  owner: UserId,
  questId: GrimoireId,
  { items, syncedAt, ...source }: ImportedCollection,
): Promise<PassageId | PassageNameConflict | "missing" | undefined> {
  const name = passageNameOf(source.collectionName);
  const at = syncedAt.toISOString();
  const result: SyncResult = { kind: "synced", at };
  const { rows } = await tx.execute<{
    id: PassageId | null;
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
      returning id, quest_id, false as reordered
    ),
    zotero as (
      insert into zotero_lists (
        list_id, quest_id, zotero_user_id, collection_key, collection_name,
        checkable, synced_at, last_sync
      )
      select id, quest_id, ${source.zoteroUserId}, ${source.collectionKey},
        ${source.collectionName}, ${source.checkable}, ${at}::timestamptz,
        ${JSON.stringify(result)}::jsonb
      from list
    ),
    ${sql.join(referenceParts(owner, items), sql.raw(", "))}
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
  return row.id ?? undefined;
}

// Adds a Zotero List passage at the end of the owner's quest, holding
// the items in their order, as one successful import. "missing" when the
// quest isn't the owner's.
async function insertZoteroPassage(
  owner: UserId,
  questId: GrimoireId,
  imported: ImportedCollection,
): Promise<PassageId | PassageNameConflict | "missing"> {
  const created = await writeTransaction("insertZoteroPassage", async (tx) => {
    const added =
      (await addPassage(tx, owner, questId, imported)) ??
      (await addPassage(tx, owner, questId, imported));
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

// Removes the owner's Zotero List passage with its references. "missing"
// when there was none.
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

export { insertZoteroPassage, removeZoteroPassage };
