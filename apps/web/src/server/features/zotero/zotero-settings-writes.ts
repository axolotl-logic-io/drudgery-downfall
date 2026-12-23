// The settings of a Zotero List passage, which are its owner's: its name and
// its checkmark tag.

import { and, eq, isNotNull, sql } from "drizzle-orm";
import type {
  PassageId,
  PassageNameConflict,
} from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  type NameConflict,
  nameConflict,
} from "@/server/features/zotero/zotero-passage-names.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import { lockingOwnedGrimoire } from "@/server/features/zotero/zotero-write-locks.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  passageOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOwnedBy,
  zoteroReferenceOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import {
  zoteroConnections,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

interface SettingsAddress {
  readonly questId: GrimoireId;
  readonly listId: PassageId;
}

// Locks the owner's quest, which every change of a list's name locks, and
// then the list. The list's settings, or undefined when it isn't theirs.
async function lockSettings(
  tx: Transaction,
  owner: UserId,
  { questId, listId }: SettingsAddress,
): Promise<
  | Pick<typeof zoteroPassages.$inferSelect, "collectionName" | "checkmarkTag">
  | undefined
> {
  const quest = lockingOwnedGrimoire(tx, owner, questId);
  const [settings] = await tx
    .select({
      collectionName: zoteroPassages.collectionName,
      checkmarkTag: zoteroPassages.checkmarkTag,
    })
    .from(zoteroPassages)
    .where(
      and(
        eq(zoteroPassages.listId, listId),
        sql`${zoteroPassages.questId} = any(array${quest})`,
        zoteroPassageOwnedBy(owner),
      ),
    )
    .for("no key update");
  return settings;
}

// Saves the owner's list name and checkmark tag (undefined when it isn't
// checkable). A name other than the collection's stops the list following
// the collection's renames. Changing the tag leaves Zotero as it is and
// waits for a sync to read the new tag. "pending" when the tag would
// change while checkmark changes wait; "needs-write" when the list would
// become checkable on a connection that can't change the library.
async function saveZoteroPassageSettings(
  owner: UserId,
  address: SettingsAddress,
  settings: {
    readonly name: string;
    readonly checkmarkTag: string | undefined;
  },
): Promise<
  "saved" | "missing" | "pending" | "needs-write" | PassageNameConflict
> {
  const { questId, listId } = address;
  const checkmarkTag = settings.checkmarkTag ?? null;
  const outcome = await writeTransaction(
    "saveZoteroPassageSettings",
    async (tx) => {
      const current = await lockSettings(tx, owner, address);
      if (current === undefined) {
        return "missing";
      }
      const doesTagChange = checkmarkTag !== current.checkmarkTag;
      const willBeCheckable =
        checkmarkTag !== null && current.checkmarkTag === null;
      const waiting = tx
        .select({ id: zoteroReferences.id })
        .from(zoteroReferences)
        .where(
          and(
            eq(zoteroReferences.listId, listId),
            isNotNull(zoteroReferences.pending),
            zoteroReferenceOwnedBy(owner),
          ),
        );
      const writable = tx
        .select({ zoteroUserId: zoteroConnections.zoteroUserId })
        .from(zoteroConnections)
        .where(
          and(zoteroConnectionOwnedBy(owner), zoteroConnections.writeAccess),
        );
      const isSaved = sql`(select outcome from verdict) = 'saved'`;
      const zotero = tx
        .update(zoteroPassages)
        .set({
          checkmarkTag,
          customName: settings.name !== passageNameOf(current.collectionName),
        })
        .where(
          and(
            eq(zoteroPassages.listId, listId),
            zoteroPassageOwnedBy(owner),
            isSaved,
          ),
        );
      const list = tx
        .update(passages)
        .set({ name: settings.name })
        .where(and(eq(passages.id, listId), passageOwnedBy(owner), isSaved));
      const { rows } = await tx.execute<
        | { outcome: "saved" | "pending" | "needs-write"; conflict: null }
        | { outcome: "name-taken"; conflict: NameConflict }
      >(sql`
        with conflict as ${nameConflict(tx, questId, settings.name, listId)},
        verdict as (
          select case
            when exists (select from conflict) then 'name-taken'
            when ${doesTagChange}::boolean and exists ${waiting} then 'pending'
            when ${willBeCheckable}::boolean and not exists ${writable}
              then 'needs-write'
            else 'saved'
          end as outcome
        ),
        zotero as ${zotero},
        list as ${list}
        select outcome, (select to_json(conflict) from conflict) as conflict
        from verdict
      `);
      const [row] = rows;
      if (row === undefined) {
        throw new Error("Saving a list's settings answered nothing");
      }
      if (row.outcome === "name-taken") {
        return { kind: row.outcome, ...row.conflict };
      }
      return row.outcome;
    },
  );
  if (outcome === "saved") {
    expireReads({ quests: [questId] });
  }
  return outcome;
}

export { saveZoteroPassageSettings };
