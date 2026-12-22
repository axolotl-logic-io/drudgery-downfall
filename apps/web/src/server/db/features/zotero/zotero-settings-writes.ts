// The settings of a Zotero List passage, which are its owner's: its name and
// its checkmark tag.

import { and, eq, isNotNull } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type {
  PassageId,
  PassageNameConflict,
} from "@/domain/passages/passage.ts";
import { findPassageNameConflict } from "@/server/db/features/passages/passage-name-reads.ts";
import { passageNameOf } from "@/server/db/features/zotero/zotero-values.ts";
import {
  lockOwnedGrimoire,
  lockOwnedZoteroPassage,
} from "@/server/db/features/zotero/zotero-write-locks.ts";
import {
  passageOwnedBy,
  zoteroConnectionOwnedBy,
  zoteroPassageOwnedBy,
  zoteroReferenceOwnedBy,
} from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import { passages } from "@/server/db/tables/passages.ts";
import {
  zoteroConnections,
  zoteroPassages,
  zoteroReferences,
} from "@/server/db/tables/zotero.ts";

// Saves the owner's list name and checkmark tag (undefined when it isn't
// checkable). A name other than the collection's stops the list following
// the collection's renames. Changing the tag leaves Zotero as it is and
// waits for a sync to read the new tag. "pending" when the tag would
// change while checkmark changes wait; "needs-write" when the list would
// become checkable on a connection that can't change the library.
async function saveZoteroPassageSettings(
  owner: UserId,
  {
    questId,
    listId,
  }: { readonly questId: GrimoireId; readonly listId: PassageId },
  settings: {
    readonly name: string;
    readonly checkmarkTag: string | undefined;
  },
): Promise<
  "saved" | "missing" | "pending" | "needs-write" | PassageNameConflict
> {
  const outcome = await writeTransaction(
    "saveZoteroPassageSettings",
    async (tx) => {
      if ((await lockOwnedGrimoire(tx, owner, questId)) === "missing") {
        return "missing";
      }
      const zotero = await lockOwnedZoteroPassage(tx, owner, questId, listId);
      if (zotero === undefined) {
        return "missing";
      }
      const conflict = await findPassageNameConflict(
        tx,
        questId,
        settings.name,
        listId,
      );
      if (conflict !== undefined) {
        return conflict;
      }
      const checkmarkTag = settings.checkmarkTag ?? null;
      if (checkmarkTag !== zotero.checkmarkTag) {
        const [waiting] = await tx
          .select({ id: zoteroReferences.id })
          .from(zoteroReferences)
          .where(
            and(
              eq(zoteroReferences.listId, listId),
              isNotNull(zoteroReferences.pending),
              zoteroReferenceOwnedBy(owner),
            ),
          )
          .limit(1);
        if (waiting !== undefined) {
          return "pending";
        }
      }
      if (checkmarkTag !== null && zotero.checkmarkTag === null) {
        const [connection] = await tx
          .select({ writeAccess: zoteroConnections.writeAccess })
          .from(zoteroConnections)
          .where(zoteroConnectionOwnedBy(owner));
        if (connection?.writeAccess !== true) {
          return "needs-write";
        }
      }
      await tx
        .update(zoteroPassages)
        .set({
          checkmarkTag,
          customName: settings.name !== passageNameOf(zotero.collectionName),
        })
        .where(
          and(eq(zoteroPassages.listId, listId), zoteroPassageOwnedBy(owner)),
        );
      await tx
        .update(passages)
        .set({ name: settings.name })
        .where(and(eq(passages.id, listId), passageOwnedBy(owner)));
      return "saved";
    },
  );
  if (outcome === "saved") {
    expireReads({ quests: [questId] });
  }
  return outcome;
}

export { saveZoteroPassageSettings };
