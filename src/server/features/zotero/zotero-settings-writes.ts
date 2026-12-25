// The settings of a Zotero List passage, which are its owner's: its name and
// whether its references show checkmarks.

import { and, eq, sql } from "drizzle-orm";
import type { PassageNameConflict } from "@/domain/features/passages/passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  type NameConflict,
  nameConflict,
} from "@/server/features/passages/passage-names.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import { lockOwnedZoteroPassage } from "@/server/features/zotero/zotero-write-locks.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import {
  passageOwnedBy,
  zoteroPassageOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { zoteroPassages } from "@/server/shared/db/tables/zotero.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

// Saves the owner's passage name and whether the passage is checkable. A name
// other than the collection's stops the passage following the collection's
// renames. A passage that stops being checkable keeps its checkmarks, unseen.
async function saveZoteroPassageSettings(
  owner: UserId,
  address: PassageAddress,
  { name, checkable }: { readonly name: string; readonly checkable: boolean },
): Promise<"saved" | "missing" | PassageNameConflict> {
  const { grimoireId, passageId } = address;
  const outcome = await writeTransaction(
    "saveZoteroPassageSettings",
    async (tx) => {
      const current = await lockOwnedZoteroPassage(
        tx,
        owner,
        address,
        "no key update",
      );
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
            eq(zoteroPassages.passageId, passageId),
            zoteroPassageOwnedBy(owner),
            isNameFree,
          ),
        );
      const passage = tx
        .update(passages)
        .set({ name })
        .where(
          and(eq(passages.id, passageId), passageOwnedBy(owner), isNameFree),
        );
      const { rows } = await tx.execute<{ conflict: NameConflict }>(sql`
        with conflict as ${nameConflict(tx, grimoireId, name, passageId)},
        zotero as ${zotero},
        passage as ${passage}
        select to_json(conflict) as conflict from conflict
      `);
      const [taken] = rows;
      if (taken !== undefined) {
        return { kind: "name-taken" as const, ...taken.conflict };
      }
      return "saved";
    },
  );
  // When the passage is missing, the owner's reads stay, because the settings
  // form still holds what they typed.
  if (outcome === "saved") {
    expireReads({ grimoires: [grimoireId] });
  }
  return outcome;
}

export { saveZoteroPassageSettings };
