import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PinEdge } from "@/domain/features/passages/passage-pin-layout.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { integersById } from "@/server/shared/db/integers-by-id.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { grimoirePins } from "@/server/shared/db/tables/grimoire-pins.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { withPinChange } from "@/shared/features/passages/passage-pin-layout.ts";

interface GrimoirePinPlacement {
  readonly grimoireId: GrimoireId;
  readonly target?: GrimoireId | undefined;
  readonly edge?: PinEdge | undefined;
}

const PIN_FIELDS = {
  grimoireId: grimoirePins.grimoireId,
  position: grimoirePins.position,
  row: grimoirePins.row,
} as const;
type PinSlot = Row<typeof PIN_FIELDS> & {
  readonly open: boolean;
};

interface PinChange {
  readonly id: GrimoireId;
  readonly position: number;
  readonly row: number | null;
}

function changedPins(
  all: readonly PinSlot[],
  { grimoireId, target, edge }: GrimoirePinPlacement,
): readonly PinChange[] {
  const slots = all.filter(({ open }) => open);
  const pins = slots.map(({ grimoireId: id, row }) => ({ id, row }));
  const arranged = withPinChange(pins, {
    kind: "move",
    id: grimoireId,
    target,
    edge,
  });
  if (arranged === pins) {
    return [];
  }

  let firstRow = 0;
  if (edge !== undefined) {
    for (const pin of all) {
      if (!pin.open && pin.row !== null) {
        firstRow = Math.max(firstRow, pin.row + 1);
      }
    }
  }
  return arranged.flatMap(({ id, row }, index) => {
    const slot = slots[index];
    if (slot === undefined) {
      return [];
    }
    const nextRow = row === null ? row : row + firstRow;
    if (slot.grimoireId === id && slot.row === nextRow) {
      return [];
    }
    return [{ id, position: slot.position, row: nextRow }];
  });
}

function changeGrimoirePin(
  user: UserId,
  ids: readonly GrimoireId[],
  write: (tx: Transaction) => Promise<PinResult>,
): Promise<PinResult> {
  return saveChange(
    { name: "changeGrimoirePin", user, changed: "grimoire-pins" },
    async (tx): Promise<PinResult> => {
      const locked = await lockGrimoires(tx, user, ids, {
        active: ids,
        strength: "no key update",
      });
      if (locked === undefined) {
        return { kind: "missing" };
      }
      return await write(tx);
    },
  );
}

function pinGrimoire(
  user: UserId,
  grimoireId: GrimoireId,
  shouldBePinned: boolean,
): Promise<PinResult> {
  return changeGrimoirePin(user, [grimoireId], async (tx) => {
    const open = await tx
      .select({ id: grimoires.id })
      .from(grimoires)
      .where(and(eq(grimoires.id, grimoireId), grimoireOpenTo(user)));
    if (open.length === 0) {
      return { kind: "missing" };
    }
    const own = eq(grimoirePins.userId, user);
    const change = shouldBePinned
      ? tx
          .insert(grimoirePins)
          .values({
            userId: user,
            grimoireId,
            position: sql`(
              select coalesce(max(${grimoirePins.position}), -1) + 1
              from ${grimoirePins} where ${own}
            )`,
          })
          .onConflictDoNothing()
          .returning({ id: grimoirePins.grimoireId })
      : tx
          .delete(grimoirePins)
          .where(and(own, eq(grimoirePins.grimoireId, grimoireId)))
          .returning({ id: grimoirePins.grimoireId });
    const changed = await change;
    return { kind: changed.length === 0 ? "unchanged" : "saved" };
  });
}

function placeGrimoirePin(user: UserId, placement: GrimoirePinPlacement): Promise<PinResult> {
  const { grimoireId, target = grimoireId } = placement;
  const ids = [grimoireId, target];
  return changeGrimoirePin(user, ids, async (tx) => {
    const pins = await tx
      .select({
        ...PIN_FIELDS,
        open: sql<boolean>`${and(eq(grimoires.status, "active"), grimoireOpenTo(user))}`,
      })
      .from(grimoirePins)
      .innerJoin(grimoires, eq(grimoires.id, grimoirePins.grimoireId))
      .where(eq(grimoirePins.userId, user))
      .orderBy(asc(grimoirePins.position));
    if (!ids.every((id) => pins.some((pin) => pin.open && pin.grimoireId === id))) {
      return { kind: "missing" };
    }
    const changes = changedPins(pins, placement);
    if (changes.length === 0) {
      return { kind: "unchanged" };
    }
    await tx
      .update(grimoirePins)
      .set({
        position: integersById(
          grimoirePins.grimoireId,
          changes.map(({ id, position }) => [id, position]),
        ),
        row: integersById(
          grimoirePins.grimoireId,
          changes.map(({ id, row }) => [id, row]),
        ),
      })
      .where(
        and(
          eq(grimoirePins.userId, user),
          inArray(
            grimoirePins.grimoireId,
            changes.map(({ id }) => id),
          ),
        ),
      );
    return { kind: "saved" };
  });
}

function setGrimoirePinPassages(
  user: UserId,
  grimoireId: GrimoireId,
  passageIds: readonly PassageId[],
): Promise<PinResult> {
  const chosen: PassageId[] = [...new Set(passageIds)];
  return changeGrimoirePin(user, [grimoireId], async (tx) => {
    const ownPin = and(eq(grimoirePins.userId, user), eq(grimoirePins.grimoireId, grimoireId));
    const [pin] = await tx
      .select({
        found: tx.$count(
          passages,
          and(eq(passages.grimoireId, grimoireId), inArray(passages.id, chosen)),
        ),
      })
      .from(grimoirePins)
      .innerJoin(grimoires, eq(grimoires.id, grimoirePins.grimoireId))
      .where(and(ownPin, grimoireOpenTo(user)));
    if (pin?.found !== chosen.length) {
      return { kind: "missing" };
    }
    const changed = await tx
      .update(grimoirePins)
      .set({ shownPassageIds: chosen })
      .where(
        and(
          ownPin,
          sql`${grimoirePins.shownPassageIds} is distinct from ${sql.param(chosen)}::uuid[]`,
        ),
      )
      .returning({ id: grimoirePins.grimoireId });
    return { kind: changed.length === 0 ? "unchanged" : "saved" };
  });
}

export { pinGrimoire, placeGrimoirePin, setGrimoirePinPassages };
