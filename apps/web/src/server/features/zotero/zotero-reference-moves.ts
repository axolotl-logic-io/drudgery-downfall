// The order of a Zotero List passage's references, which everyone in the
// quest may change.

import { and, eq, ne, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { ReferenceAddress } from "@/server/features/zotero/zotero-reference-writes.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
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

// Puts the reference in its new place, in one statement, once tx holds the
// list, which every change to its order locks. The statement reads the order
// and the member's access itself, because both may have changed while tx
// waited for the list.
async function placeReference(
  tx: Transaction,
  user: UserId,
  {
    listId,
    referenceId,
    before,
  }: {
    readonly listId: PassageId;
    readonly referenceId: ZoteroReferenceId;
    readonly before: ZoteroReferenceId | undefined;
  },
): Promise<"saved" | "unchanged" | "missing"> {
  const isOfList = and(
    eq(zoteroReferences.listId, listId),
    zoteroReferenceOpenTo(user),
  );
  // The other references in their order, from 0, and how many of them come
  // before the reference now.
  const others = tx
    .select({
      id: zoteroReferences.id,
      place:
        sql`row_number() over (order by ${zoteroReferences.position}, ${zoteroReferences.id}) - 1`.as(
          "place",
        ),
      isEarlier:
        sql`(${zoteroReferences.position}, ${zoteroReferences.id}) < (select position, id from moving)`.as(
          "is_earlier",
        ),
    })
    .from(zoteroReferences)
    .where(and(isOfList, ne(zoteroReferences.id, referenceId)));
  const moving = tx
    .select({ id: zoteroReferences.id, position: zoteroReferences.position })
    .from(zoteroReferences)
    .where(and(isOfList, eq(zoteroReferences.id, referenceId)));
  let target = sql`(select count(*) from others)`;
  if (before !== undefined) {
    target = sql`(select place from others where id = ${before})`;
  }
  const placed = tx
    .update(zoteroReferences)
    .set({ position: sql`places.place` })
    .from(
      sql`(
        select others.id, others.place + (others.place >= move.target)::int as place
        from others, move
        union all
        select move.id, move.target from move
      ) places`,
    )
    .where(
      and(
        isOfList,
        sql`places.id = ${zoteroReferences.id}`,
        sql`places.place <> ${zoteroReferences.position}`,
        sql`(select target <> origin from move)`,
      ),
    );
  const reordered = tx
    .update(zoteroPassages)
    .set({ reordered: true })
    .where(
      and(
        eq(zoteroPassages.listId, listId),
        zoteroPassageOpenTo(user),
        sql`(select target <> origin from move)`,
      ),
    );
  const { rows } = await tx.execute<{ outcome: "saved" | "unchanged" }>(sql`
    with moving as ${moving},
    others as ${others},
    move as (
      select id, ${target} as target,
        (select count(*) from others where is_earlier) as origin
      from moving
    ),
    placed as ${placed},
    reordered as ${reordered}
    select case when target = origin then 'unchanged' else 'saved' end as outcome
    from move where target is not null
  `);
  return rows[0]?.outcome ?? "missing";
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
    return await placeReference(tx, user, { listId, referenceId, before });
  });
  if (outcome === "saved") {
    expireReads({ quests: [questId] });
  }
  return outcome;
}

export { moveZoteroReference };
