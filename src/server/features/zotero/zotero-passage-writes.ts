import { and, eq, sql } from "drizzle-orm";
import type { PassageId, PassageNameConflict } from "@/domain/features/passages/passage.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import {
  lastPlace,
  type MovedPart,
  movePart,
  type PartMove,
} from "@/server/features/passages/part-moves.ts";
import { type NameConflict, nameConflict } from "@/server/features/passages/passage-names.ts";
import type { ZoteroItem } from "@/server/features/zotero/api/zotero-library.ts";
import type { FoundCollection } from "@/server/features/zotero/zotero-sync-writes.ts";
import { referenceParts } from "@/server/features/zotero/zotero-synced-rows.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import { lockOwnedGoal } from "@/server/features/zotero/zotero-write-locks.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { passageOwnedBy } from "@/server/shared/db/owner-scope.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { FIRST_DAYS } from "@/shared/constants/schedules.ts";

interface ImportedCollection extends FoundCollection {
  readonly items: readonly ZoteroItem[];
  readonly zoteroUserId: string;
  readonly collectionKey: string;
  readonly checkable: boolean;
  readonly days?: readonly number[] | undefined;
}

type AddedPassage =
  | { readonly kind: "saved"; readonly id: PassageId }
  | { readonly kind: "missing" }
  | PassageNameConflict;

async function addPassage(
  tx: Transaction,
  owner: UserId,
  goalId: GoalId,
  { items, syncedAt, days = FIRST_DAYS["zotero-collection"], ...source }: ImportedCollection,
): Promise<AddedPassage> {
  const locked = await lockOwnedGoal(tx, owner, goalId, "no key update");
  if (locked === undefined) {
    return { kind: "missing" };
  }
  const name = passageNameOf(source.collectionName);
  const { rows } = await tx.execute<
    { id: PassageId; conflict: null } | { id: null; conflict: NameConflict }
  >(sql`
    with conflict as ${nameConflict(tx, goalId, name)},
    passage as (
      insert into passages (goal_id, name, type, position, days)
      select ${goalId}::uuid, ${name}, 'zotero-collection', ${lastPlace(goalId)},
        ${`{${days.join()}}`}::integer[]
      where not exists (select from conflict)
      returning id, goal_id, false as reordered
    ),
    zotero as (
      insert into zotero_passages (
        passage_id, goal_id, zotero_user_id, collection_key, collection_name,
        checkable, synced_at, items_version
      )
      select id, goal_id, ${source.zoteroUserId}, ${source.collectionKey},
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
  return { kind: "saved", id: row.id };
}

function insertZoteroPassage(
  owner: UserId,
  goalId: GoalId,
  imported: ImportedCollection,
): Promise<AddedPassage> {
  const changed = { goals: [goalId] };
  return saveChange({ name: "insertZoteroPassage", user: owner, changed }, (tx) =>
    addPassage(tx, owner, goalId, imported),
  );
}

function moveZoteroPassage(owner: UserId, move: PartMove): Promise<MovedPart> {
  const changed = { accounts: [owner], goals: [move.goalId, move.destination] };
  return saveChange({ name: "moveZoteroPassage", user: owner, changed }, (tx) =>
    movePart(tx, owner, "zotero-collection", move),
  );
}

function removeZoteroPassage(
  owner: UserId,
  goalId: GoalId,
  passageId: PassageId,
): Promise<WriteResult> {
  const changed = { goals: [goalId] };
  return saveChange(
    { name: "removeZoteroPassage", user: owner, changed },
    async (tx): Promise<WriteResult> => {
      const locked = await lockOwnedGoal(tx, owner, goalId, "update");
      if (locked === undefined) {
        return { kind: "missing" };
      }
      const removed = await tx
        .delete(passages)
        .where(
          and(
            eq(passages.id, passageId),
            eq(passages.goalId, goalId),
            eq(passages.type, "zotero-collection"),
            passageOwnedBy(owner),
          ),
        )
        .returning({ id: passages.id });
      return { kind: removed.length === 0 ? "missing" : "saved" };
    },
  );
}

export type { AddedPassage };
export { insertZoteroPassage, moveZoteroPassage, removeZoteroPassage };
