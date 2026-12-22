// What everyone in a quest may change about a reference of its Zotero List
// passages: its checkmark, its place in the list and its Burial.

import { and, eq, exists, sql } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import type { ZoteroReferenceId } from "@/domain/zotero/zotero.ts";
import type { ReferenceRow } from "@/server/db/features/zotero/zotero-passage-reads.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { moveBefore } from "@/server/db/shared/move-before.ts";
import {
  zoteroPassageOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import { users } from "@/server/db/tables/users.ts";
import { zoteroPassages, zoteroReferences } from "@/server/db/tables/zotero.ts";

interface ReferenceAddress {
  readonly questId: GrimoireId;
  readonly listId: PassageId;
  readonly referenceId: ZoteroReferenceId;
}

interface LockedReference {
  readonly reference: Pick<
    ReferenceRow,
    "id" | "buried" | "checked" | "itemKey"
  >;
  readonly zotero: Pick<
    typeof zoteroPassages.$inferSelect,
    "checkmarkTag" | "tagRead" | "unavailable"
  >;
}

// Member edits share one lock and access check. The writer's account and then
// the list stay until tx finishes: a new note refers to both, and removing
// either takes its lock before the reference's. Both locks let moves and
// syncs go on. Reordering locks the list alone and keeps its own transaction.
async function editReference<Result extends string>(
  operation: "markZoteroReference" | "buryZoteroReference" | "saveZoteroNote",
  user: UserId,
  { questId, listId, referenceId }: ReferenceAddress,
  edit: (tx: Transaction, row: LockedReference) => Promise<Result>,
): Promise<Result | "missing"> {
  const outcome = await writeTransaction(operation, async (tx) => {
    const account = tx
      .$with("account")
      .as(
        tx
          .select({ id: users.id })
          .from(users)
          .where(eq(users.id, user))
          .for("key share"),
      );
    const list = tx.$with("list").as(
      tx
        .select({
          listId: zoteroPassages.listId,
          checkmarkTag: zoteroPassages.checkmarkTag,
          tagRead: zoteroPassages.tagRead,
          unavailable: zoteroPassages.unavailable,
        })
        .from(zoteroPassages)
        .where(
          and(
            eq(zoteroPassages.listId, listId),
            eq(zoteroPassages.questId, questId),
            zoteroPassageOpenTo(user),
            exists(tx.select({ id: account.id }).from(account)),
          ),
        )
        .for("key share"),
    );
    const [row] = await tx
      .with(account, list)
      .select({
        reference: {
          id: zoteroReferences.id,
          buried: zoteroReferences.buried,
          checked: zoteroReferences.checked,
          itemKey: zoteroReferences.itemKey,
        },
        zotero: {
          checkmarkTag: list.checkmarkTag,
          tagRead: list.tagRead,
          unavailable: list.unavailable,
        },
      })
      .from(list)
      .innerJoin(zoteroReferences, eq(zoteroReferences.listId, list.listId))
      .where(
        and(eq(zoteroReferences.id, referenceId), zoteroReferenceOpenTo(user)),
      )
      .for("update", { of: zoteroReferences });
    if (row === undefined) {
      return "missing";
    }
    return edit(tx, row);
  });
  if (outcome === "saved") {
    expireReads({ quests: [questId] });
  }
  return outcome;
}

// Sets user's checkmark on the reference as the list's pending change: the
// latest mark wins, and a mark back to the synced checkmark leaves nothing
// pending. "closed" when the list takes no marks now.
function markZoteroReference(
  user: UserId,
  address: ReferenceAddress,
  isChecked: boolean,
): Promise<"saved" | "missing" | "closed"> {
  return editReference(
    "markZoteroReference",
    user,
    address,
    async (
      tx: Transaction,
      { reference, zotero }: LockedReference,
    ): Promise<"saved" | "closed"> => {
      if (
        zotero.checkmarkTag === null ||
        zotero.tagRead !== zotero.checkmarkTag ||
        zotero.unavailable !== null ||
        reference.checked === null
      ) {
        return "closed";
      }
      // Null when the next sync has nothing to change.
      let willBeChecked: boolean | null = isChecked;
      if (isChecked === reference.checked) {
        willBeChecked = null;
      }
      await tx
        .update(zoteroReferences)
        .set({
          pending: willBeChecked,
          markRevision: sql`${zoteroReferences.markRevision} + 1`,
        })
        .where(
          and(
            eq(zoteroReferences.id, reference.id),
            zoteroReferenceOpenTo(user),
          ),
        );
      return "saved";
    },
  );
}

// Moves the reference to just before the reference before, or to the end
// of the list when before is undefined, for everyone in the quest. From
// then on a sync keeps the list's order. The order stays in Drudgery's Downfall:
// a Zotero collection has none.
async function moveZoteroReference(
  user: UserId,
  { questId, listId, referenceId }: ReferenceAddress,
  before: ZoteroReferenceId | undefined,
): Promise<"saved" | "unchanged" | "missing"> {
  const outcome = await writeTransaction("moveZoteroReference", async (tx) => {
    // The list's row first, as a sync's finish locks it, so neither waits
    // on the other's references. This lock lets a member's edit have its key
    // share of the list.
    const [zotero] = await tx
      .select({ listId: zoteroPassages.listId })
      .from(zoteroPassages)
      .where(
        and(
          eq(zoteroPassages.listId, listId),
          eq(zoteroPassages.questId, questId),
          zoteroPassageOpenTo(user),
        ),
      )
      .for("no key update");
    if (zotero === undefined) {
      return "missing";
    }
    const rows = await tx
      .select({ id: zoteroReferences.id })
      .from(zoteroReferences)
      .where(
        and(eq(zoteroReferences.listId, listId), zoteroReferenceOpenTo(user)),
      )
      .orderBy(zoteroReferences.position, zoteroReferences.id)
      .for("update");
    const position = moveBefore(
      zoteroReferences.id,
      rows.map(({ id }) => id),
      referenceId,
      before,
    );
    if (typeof position === "string") {
      return position;
    }
    await tx
      .update(zoteroReferences)
      .set({ position })
      .where(
        and(eq(zoteroReferences.listId, listId), zoteroReferenceOpenTo(user)),
      );
    await tx
      .update(zoteroPassages)
      .set({ reordered: true })
      .where(and(eq(zoteroPassages.listId, listId), zoteroPassageOpenTo(user)));
    return "saved";
  });
  if (outcome === "saved") {
    expireReads({ quests: [questId] });
  }
  return outcome;
}

// Buries the reference, setting it aside under the list's Buried section,
// or unburies it, for everyone in the quest. The reference keeps its place
// in the list's order throughout, so it comes back there. Burial stays in
// Drudgery's Downfall: a sync sends nothing for it and keeps it.
function buryZoteroReference(
  user: UserId,
  address: ReferenceAddress,
  shouldBury: boolean,
): Promise<"saved" | "unchanged" | "missing"> {
  return editReference(
    "buryZoteroReference",
    user,
    address,
    async (
      tx: Transaction,
      { reference }: LockedReference,
    ): Promise<"saved" | "unchanged"> => {
      if (reference.buried === shouldBury) {
        return "unchanged";
      }
      await tx
        .update(zoteroReferences)
        .set({ buried: shouldBury })
        .where(
          and(
            eq(zoteroReferences.id, reference.id),
            zoteroReferenceOpenTo(user),
          ),
        );
      return "saved";
    },
  );
}

export type { LockedReference, ReferenceAddress };
export {
  buryZoteroReference,
  editReference,
  markZoteroReference,
  moveZoteroReference,
};
