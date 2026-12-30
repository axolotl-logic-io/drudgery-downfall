import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PassagePin, PinEdge } from "@/domain/features/passages/passage-pin-layout.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockedGrimoires, lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { integersById } from "@/server/shared/db/integers-by-id.ts";
import { passageOpenTo } from "@/server/shared/db/owner-scope.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { withPinChange } from "@/shared/features/passages/passage-pin-layout.ts";

function pinPassage(
  user: UserId,
  grimoireId: GrimoireId,
  passageId: PassageId,
  shouldPin: boolean,
): Promise<PinResult> {
  const changed = { grimoires: [grimoireId] };
  return saveChange({ name: "pinPassage", user, changed }, async (tx): Promise<PinResult> => {
    if ((await lockGrimoires(tx, user, [grimoireId])) === undefined) {
      return { kind: "missing" };
    }
    let pinnedPosition = sql`null`;
    if (shouldPin) {
      pinnedPosition = sql`(
        select coalesce(max(pinned_position), -1) + 1
        from passages where grimoire_id = ${grimoireId}
      )`;
    }
    const found = tx
      .select({ id: passages.id, pinnedPosition: passages.pinnedPosition })
      .from(passages)
      .where(
        and(eq(passages.grimoireId, grimoireId), eq(passages.id, passageId), passageOpenTo(user)),
      );
    const { rows } = await tx.execute<{ saved: boolean }>(sql`
      with passage as (${found}),
      saved as (
        update passages set pinned_position = ${pinnedPosition}, pinned_row = null
        where id = (
          select id from passage
          where (pinned_position is not null) <> ${shouldPin}::boolean
        )
        returning id
      )
      select exists (select from saved) as saved from passage
    `);
    const [row] = rows;
    if (row === undefined) {
      return { kind: "missing" };
    }
    if (row.saved) {
      return { kind: "saved" };
    }
    return { kind: "unchanged" };
  });
}

async function lockPins(
  tx: Transaction,
  user: UserId,
  grimoireId: GrimoireId,
): Promise<readonly PassagePin[]> {
  const grimoire = lockedGrimoires(tx, user, [grimoireId]);
  const rows = await tx
    .with(grimoire)
    .select({
      id: passages.id,
      position: passages.position,
      pinnedPosition: passages.pinnedPosition,
      row: passages.pinnedRow,
    })
    .from(passages)
    .where(sql`${passages.grimoireId} = any(array(select id from ${grimoire}))`)
    .orderBy(asc(passages.id))
    .for("no key update", { of: passages });
  return rows
    .flatMap(({ id, position, pinnedPosition, row }) => {
      if (pinnedPosition === null) {
        return [];
      }
      return [{ id, position, pinnedPosition, row }];
    })
    .toSorted(
      (one, other) => one.pinnedPosition - other.pinnedPosition || one.position - other.position,
    )
    .map(({ id, row }) => ({ id, row }));
}

function placePinnedPassage(
  user: UserId,
  grimoireId: GrimoireId,
  {
    passageId,
    target,
    edge,
  }: {
    readonly passageId: PassageId;
    readonly target?: PassageId | undefined;
    readonly edge?: PinEdge | undefined;
  },
): Promise<PinResult> {
  const changed = { grimoires: [grimoireId] };
  return saveChange(
    { name: "placePinnedPassage", user, changed },
    async (tx): Promise<PinResult> => {
      const pins = await lockPins(tx, user, grimoireId);
      const ids = pins.map(({ id }) => id);
      if (!ids.includes(passageId) || (target !== undefined && !ids.includes(target))) {
        return { kind: "missing" };
      }
      const arranged = withPinChange(pins, {
        kind: "move",
        id: passageId,
        target,
        edge,
      });
      const open = and(
        eq(passages.grimoireId, grimoireId),
        inArray(passages.id, ids),
        passageOpenTo(user),
      );
      if (arranged === pins) {
        const still = await tx.select({ id: passages.id }).from(passages).where(open);
        if (still.length === 0) {
          return { kind: "missing" };
        }
        return { kind: "unchanged" };
      }
      const saved = await tx
        .update(passages)
        .set({
          pinnedPosition: integersById(
            passages.id,
            arranged.map(({ id }, position) => [id, position]),
          ),
          pinnedRow: integersById(
            passages.id,
            arranged.map(({ id, row }) => [id, row]),
          ),
        })
        .where(open)
        .returning({ id: passages.id });
      if (saved.length === 0) {
        return { kind: "missing" };
      }
      return { kind: "saved" };
    },
  );
}

export { pinPassage, placePinnedPassage };
