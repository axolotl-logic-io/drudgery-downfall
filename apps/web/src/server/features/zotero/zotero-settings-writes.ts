// The settings of a Zotero List passage, which are its owner's: its name and
// whether its references show checkmarks.

import { and, eq, sql } from "drizzle-orm";
import type { PassageNameConflict } from "@/domain/features/passages/passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  type NameConflict,
  nameConflict,
} from "@/server/features/zotero/zotero-passage-names.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import {
  lockOwnedZoteroPassage,
  type PassageAddress,
} from "@/server/features/zotero/zotero-write-locks.ts";
import {
  passageOwnedBy,
  zoteroPassageOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { zoteroPassages } from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

// Saves the owner's list name and whether the list is checkable. A name
// other than the collection's stops the list following the collection's
// renames. A list that stops being checkable keeps its checkmarks, unseen.
async function saveZoteroPassageSettings(
  owner: UserId,
  address: PassageAddress,
  { name, checkable }: { readonly name: string; readonly checkable: boolean },
): Promise<"saved" | "missing" | PassageNameConflict> {
  const { questId, listId } = address;
  const outcome = await writeTransaction(
    "saveZoteroPassageSettings",
    async (tx) => {
      const current = await lockOwnedZoteroPassage(tx, owner, address);
      if (current === undefined) {
        return "missing";
      }
      const isNameFree = sql`not exists (select from conflict)`;
      const zotero = tx
        .update(zoteroPassages)
        .set({
          checkable,
          customName: name !== passageNameOf(current.collectionName),
        })
        .where(
          and(
            eq(zoteroPassages.listId, listId),
            zoteroPassageOwnedBy(owner),
            isNameFree,
          ),
        );
      const list = tx
        .update(passages)
        .set({ name })
        .where(and(eq(passages.id, listId), passageOwnedBy(owner), isNameFree));
      const { rows } = await tx.execute<{ conflict: NameConflict }>(sql`
        with conflict as ${nameConflict(tx, questId, name, listId)},
        zotero as ${zotero},
        list as ${list}
        select to_json(conflict) as conflict from conflict
      `);
      const [taken] = rows;
      if (taken !== undefined) {
        return { kind: "name-taken" as const, ...taken.conflict };
      }
      return "saved";
    },
  );
  if (outcome === "saved") {
    expireReads({ quests: [questId] });
  }
  return outcome;
}

export { saveZoteroPassageSettings };
