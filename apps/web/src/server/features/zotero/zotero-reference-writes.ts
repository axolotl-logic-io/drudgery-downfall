// What everyone in a quest may change about a reference of its Zotero List
// passages: its checkmark and its Burial. zotero-reference-moves.ts changes its
// place in the list.

import { and, eq } from "drizzle-orm";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { PassageAddress } from "@/server/features/zotero/zotero-write-locks.ts";
import {
  zoteroPassageOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import {
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

interface ReferenceAddress extends PassageAddress {
  readonly referenceId: ZoteroReferenceId;
}

// Checks or unchecks the reference, or sets it aside under the list's Buried
// section or takes it out again, for everyone in the quest. A buried
// reference keeps its place in the list's order, so it comes back there.
// "closed" when the list doesn't show the checkmark to change.
async function editZoteroReference(
  user: UserId,
  { questId, listId, referenceId }: ReferenceAddress,
  edit: { readonly checked?: boolean; readonly buried?: boolean },
): Promise<"saved" | "unchanged" | "missing" | "closed"> {
  const outcome = await writeTransaction("editZoteroReference", async (tx) => {
    const isReference = and(
      eq(zoteroReferences.id, referenceId),
      zoteroReferenceOpenTo(user),
    );
    const [current] = await tx
      .select({
        checkable: zoteroPassages.checkable,
        checked: zoteroReferences.checked,
        buried: zoteroReferences.buried,
      })
      .from(zoteroReferences)
      .innerJoin(
        zoteroPassages,
        eq(zoteroPassages.listId, zoteroReferences.listId),
      )
      .where(
        and(
          isReference,
          eq(zoteroPassages.listId, listId),
          eq(zoteroPassages.questId, questId),
          zoteroPassageOpenTo(user),
        ),
      )
      .for("update", { of: zoteroReferences });
    if (current === undefined) {
      return "missing";
    }
    const { checkable, checked, buried } = current;
    if (edit.checked !== undefined && !checkable) {
      return "closed";
    }
    if (
      (edit.checked ?? checked) === checked &&
      (edit.buried ?? buried) === buried
    ) {
      return "unchanged";
    }
    await tx.update(zoteroReferences).set(edit).where(isReference);
    return "saved";
  });
  if (outcome === "saved") {
    expireReads({ quests: [questId] });
  }
  return outcome;
}

export type { ReferenceAddress };
export { editZoteroReference };
