// What everyone in a quest may change about a reference of its Zotero List
// passages: its checkmark and its Burial. zotero-reference-moves.ts changes its
// place in the list.

import { and, eq, exists, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { ReferenceRow } from "@/server/features/zotero/zotero-passage-reads.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  zoteroPassageOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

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
// syncs go on. A move locks the list alone (zotero-reference-moves.ts).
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
export { buryZoteroReference, editReference, markZoteroReference };
