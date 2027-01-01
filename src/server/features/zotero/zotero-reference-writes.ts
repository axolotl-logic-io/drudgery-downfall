import { and, eq, ne, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { ZoteroReferenceId } from "@/domain/features/zotero/zotero.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import type { PassageAddress } from "@/server/shared/db/goal-write-lock.ts";
import { zoteroPassageOpenTo, zoteroReferenceOpenTo } from "@/server/shared/db/owner-scope.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { zoteroPassages, zoteroReferences } from "@/server/shared/db/tables/zotero.ts";

interface ReferenceAddress extends PassageAddress {
  readonly referenceId: ZoteroReferenceId;
}

function editZoteroReference(
  user: UserId,
  { goalId, passageId, referenceId }: ReferenceAddress,
  edit: { readonly checked?: boolean; readonly buried?: boolean },
): Promise<WriteResult<"unchanged" | "missing" | "closed">> {
  const changed = { goals: [goalId] };
  return saveChange(
    { name: "editZoteroReference", user, changed },
    async (tx): Promise<WriteResult<"unchanged" | "missing" | "closed">> => {
      const isReference = and(eq(zoteroReferences.id, referenceId), zoteroReferenceOpenTo(user));
      const [current] = await tx
        .select({
          checkable: zoteroPassages.checkable,
          checked: zoteroReferences.checked,
          buried: zoteroReferences.buried,
        })
        .from(zoteroReferences)
        .innerJoin(zoteroPassages, eq(zoteroPassages.passageId, zoteroReferences.passageId))
        .where(
          and(
            isReference,
            eq(zoteroPassages.passageId, passageId),
            eq(zoteroPassages.goalId, goalId),
            zoteroPassageOpenTo(user),
          ),
        )
        .for("no key update", { of: zoteroReferences });
      if (current === undefined) {
        return { kind: "missing" };
      }
      const { checkable, checked, buried } = current;
      if (edit.checked !== undefined && !checkable) {
        return { kind: "closed" };
      }
      if ((edit.checked ?? checked) === checked && (edit.buried ?? buried) === buried) {
        return { kind: "unchanged" };
      }
      const isMarkChanged = edit.checked !== undefined && edit.checked !== checked;
      await tx
        .update(zoteroReferences)
        .set({
          ...edit,
          ...(isMarkChanged ? { checkedAt: edit.checked ? databaseInstant() : null } : {}),
        })
        .where(isReference);
      return { kind: "saved" };
    },
  );
}

async function placeReference(
  tx: Transaction,
  user: UserId,
  {
    passageId,
    referenceId,
    before,
  }: {
    readonly passageId: PassageId;
    readonly referenceId: ZoteroReferenceId;
    readonly before: ZoteroReferenceId | undefined;
  },
): Promise<WriteResult<"unchanged" | "missing">> {
  const isOfPassage = and(eq(zoteroReferences.passageId, passageId), zoteroReferenceOpenTo(user));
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
    .where(and(isOfPassage, ne(zoteroReferences.id, referenceId)));
  const moving = tx
    .select({ id: zoteroReferences.id, position: zoteroReferences.position })
    .from(zoteroReferences)
    .where(and(isOfPassage, eq(zoteroReferences.id, referenceId)));
  const target =
    before === undefined
      ? sql`(select count(*) from others)`
      : sql`(select place from others where id = ${before})`;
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
        isOfPassage,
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
        eq(zoteroPassages.passageId, passageId),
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
  return { kind: rows[0]?.outcome ?? "missing" };
}

function moveZoteroReference(
  user: UserId,
  { goalId, passageId, referenceId }: ReferenceAddress,
  before: ZoteroReferenceId | undefined,
): Promise<WriteResult<"unchanged" | "missing">> {
  const changed = { goals: [goalId] };
  return saveChange(
    { name: "moveZoteroReference", user, changed },
    async (tx): Promise<WriteResult<"unchanged" | "missing">> => {
      const [zotero] = await tx
        .select({ passageId: zoteroPassages.passageId })
        .from(zoteroPassages)
        .where(
          and(
            eq(zoteroPassages.passageId, passageId),
            eq(zoteroPassages.goalId, goalId),
            zoteroPassageOpenTo(user),
          ),
        )
        .for("no key update");
      if (zotero === undefined) {
        return { kind: "missing" };
      }
      return await placeReference(tx, user, { passageId, referenceId, before });
    },
  );
}

export { editZoteroReference, moveZoteroReference };
