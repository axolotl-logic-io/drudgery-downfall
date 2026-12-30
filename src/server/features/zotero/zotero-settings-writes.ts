import { and, eq, sql } from "drizzle-orm";
import type { PassageNameConflict } from "@/domain/features/passages/passage.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { type NameConflict, nameConflict } from "@/server/features/passages/passage-names.ts";
import { passageNameOf } from "@/server/features/zotero/zotero-values.ts";
import { lockOwnedZoteroPassage } from "@/server/features/zotero/zotero-write-locks.ts";
import type { PassageAddress } from "@/server/shared/db/grimoire-write-lock.ts";
import { passageOwnedBy, zoteroPassageOwnedBy } from "@/server/shared/db/owner-scope.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { zoteroPassages } from "@/server/shared/db/tables/zotero.ts";

function saveZoteroPassageSettings(
  owner: UserId,
  address: PassageAddress,
  { name, checkable }: { readonly name: string; readonly checkable: boolean },
): Promise<WriteResult | PassageNameConflict> {
  const { grimoireId, passageId } = address;
  const changed = { grimoires: [grimoireId] };
  return saveChange(
    { name: "saveZoteroPassageSettings", user: owner, changed },
    async (tx): Promise<WriteResult | PassageNameConflict> => {
      const current = await lockOwnedZoteroPassage(tx, owner, address, "no key update");
      if (current === undefined) {
        return { kind: "missing" };
      }
      const isNameFree = sql`not exists (select from conflict)`;
      const zotero = tx
        .update(zoteroPassages)
        .set({
          checkable,
          customName: name !== passageNameOf(current.collectionName),
        })
        .where(
          and(eq(zoteroPassages.passageId, passageId), zoteroPassageOwnedBy(owner), isNameFree),
        );
      const passage = tx
        .update(passages)
        .set({ name })
        .where(and(eq(passages.id, passageId), passageOwnedBy(owner), isNameFree));
      const { rows } = await tx.execute<{ conflict: NameConflict }>(sql`
        with conflict as ${nameConflict(tx, grimoireId, name, passageId)},
        zotero as ${zotero},
        passage as ${passage}
        select to_json(conflict) as conflict from conflict
      `);
      const [taken] = rows;
      if (taken !== undefined) {
        return { kind: "name-taken", ...taken.conflict };
      }
      return { kind: "saved" };
    },
  );
}

export { saveZoteroPassageSettings };
