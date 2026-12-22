import { and, asc, eq, inArray, type SQL, sql } from "drizzle-orm";
import { GRIMOIRE_ID, type GrimoireId, type UserId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import type { PinEdge } from "@/domain/passages/passage-pin-layout.ts";
import type { PinResult } from "@/domain/pins.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { lockGrimoires } from "@/server/db/shared/grimoire-write-lock.ts";
import { integersById } from "@/server/db/shared/integers-by-id.ts";
import { grimoireOpenTo } from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import { grimoirePins } from "@/server/db/tables/grimoire-pins.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { withPinChange } from "@/shared/rules/passages/passage-pin-layout.ts";

interface GrimoirePinPlacement {
  readonly questId: GrimoireId;
  readonly target?: GrimoireId | undefined;
  readonly edge?: PinEdge | undefined;
}

type PinWrite = "missing" | "unchanged" | readonly GrimoireId[];

function pinOf(user: UserId, questId: GrimoireId): SQL | undefined {
  return and(eq(grimoirePins.userId, user), eq(grimoirePins.questId, questId));
}

// The user's pin of the quest, or null without one. Undefined when the quest
// isn't open to user. Call it once the quest is locked.
async function readPin(
  tx: Transaction,
  user: UserId,
  questId: GrimoireId,
): Promise<typeof grimoirePins.$inferSelect | null | undefined> {
  const [quest] = await tx
    .select({ pin: grimoirePins })
    .from(quests)
    .leftJoin(grimoirePins, pinOf(user, questId))
    .where(and(eq(quests.id, questId), grimoireOpenTo(user)));
  return quest?.pin;
}

async function movePin(
  tx: Transaction,
  user: UserId,
  { questId, target, edge }: GrimoirePinPlacement,
): Promise<PinWrite> {
  const all = await tx
    .select()
    .from(grimoirePins)
    .where(eq(grimoirePins.userId, user))
    .orderBy(asc(grimoirePins.position));
  const visible = await tx
    .select({ id: quests.id })
    .from(quests)
    .where(
      and(
        grimoireOpenTo(user),
        eq(quests.status, "active"),
        inArray(
          quests.id,
          all.map(({ questId: id }) => id),
        ),
      ),
    );
  const open = new Set(visible.map(({ id }) => id));
  const slots = all.filter(({ questId: id }) => open.has(id));
  if (!open.has(questId) || (target !== undefined && !open.has(target))) {
    return "missing";
  }
  const pins = slots.map(({ questId: id, row }) => ({
    id: GRIMOIRE_ID.parse(id),
    row,
  }));
  const arranged = withPinChange(pins, {
    kind: "move",
    id: questId,
    target,
    edge,
  });
  if (arranged === pins) {
    return "unchanged";
  }

  // Keep hidden pins in their slots. An edge move creates new row numbers
  // that stay distinct from rows a hidden pin can bring back.
  let firstRow = 0;
  if (edge !== undefined) {
    for (const pin of all) {
      if (!open.has(pin.questId) && pin.row !== null) {
        firstRow = Math.max(firstRow, pin.row + 1);
      }
    }
  }
  const changes = arranged.flatMap(({ id, row }, index) => {
    const slot = slots[index];
    if (slot === undefined) {
      return [];
    }
    let nextRow = row;
    if (row !== null) {
      nextRow = row + firstRow;
    }
    if (slot.questId === id && slot.row === nextRow) {
      return [];
    }
    return [{ id, position: slot.position, row: nextRow }];
  });
  if (changes.length === 0) {
    return "unchanged";
  }
  const ids = changes.map(({ id }) => id);
  await tx
    .update(grimoirePins)
    .set({
      position: integersById(
        grimoirePins.questId,
        changes.map(({ id, position }) => [id, position]),
      ),
      row: integersById(
        grimoirePins.questId,
        changes.map(({ id, row }) => [id, row]),
      ),
    })
    .where(
      and(eq(grimoirePins.userId, user), inArray(grimoirePins.questId, ids)),
    );
  return ids;
}

// Account locking serializes changes to the order. Quest locking keeps
// membership, status and passage moves stable while validating a write.
async function changeGrimoirePin(
  user: UserId,
  ids: readonly GrimoireId[],
  write: (tx: Transaction) => Promise<PinWrite>,
): Promise<PinResult> {
  const outcome = await writeTransaction(
    "changeGrimoirePin",
    async (tx): Promise<PinWrite> => {
      const locked = await lockGrimoires(tx, user, ids, {
        active: ids,
        strength: "no key update",
      });
      if (locked === "missing") {
        return "missing";
      }
      return await write(tx);
    },
  );
  if (typeof outcome === "string") {
    return outcome;
  }
  expireReads({ accounts: [user], quests: outcome });
  return "saved";
}

function pinGrimoire(
  user: UserId,
  questId: GrimoireId,
  shouldBePinned: boolean,
): Promise<PinResult> {
  return changeGrimoirePin(user, [questId], async (tx) => {
    const pin = await readPin(tx, user, questId);
    if (pin === undefined) {
      return "missing";
    }
    const isPinned = pin !== null;
    if (isPinned === shouldBePinned) {
      return "unchanged";
    }
    if (shouldBePinned) {
      // The account's lock keeps another pin from taking this place.
      const next = tx
        .select({ position: sql`coalesce(max(position), -1) + 1` })
        .from(grimoirePins)
        .where(eq(grimoirePins.userId, user));
      await tx
        .insert(grimoirePins)
        .values({ userId: user, questId, position: sql`${next}` });
    } else {
      await tx.delete(grimoirePins).where(pinOf(user, questId));
    }
    return [questId];
  });
}

// Without an edge, places the pin before its target, or last if omitted.
function placeGrimoirePin(
  user: UserId,
  placement: GrimoirePinPlacement,
): Promise<PinResult> {
  const { questId, target, edge } = placement;
  if (edge !== undefined && target === undefined) {
    return Promise.resolve("missing");
  }
  const ids = [questId];
  if (target !== undefined && target !== questId) {
    ids.push(target);
  }
  return changeGrimoirePin(user, ids, (tx) => movePin(tx, user, placement));
}

// Saves an ordered selection of passages, or follows the grimoire's pins
// when passed null. A selection containing a missing passage changes nothing.
function setGrimoirePinPassages(
  user: UserId,
  questId: GrimoireId,
  listIds: readonly PassageId[] | null,
): Promise<PinResult> {
  return changeGrimoirePin(user, [questId], async (tx) => {
    const pin = await readPin(tx, user, questId);
    if (pin === undefined || pin === null) {
      return "missing";
    }
    let checked: PassageId[] | null = null;
    if (listIds !== null) {
      checked = [...new Set(listIds)];
      const found = await tx
        .select({ id: passages.id })
        .from(passages)
        .where(
          and(eq(passages.questId, questId), inArray(passages.id, checked)),
        );
      if (found.length !== checked.length) {
        return "missing";
      }
      if (
        pin.shownPassageIds?.length === checked.length &&
        checked.every((id, index) => id === pin.shownPassageIds?.[index])
      ) {
        return "unchanged";
      }
    } else if (pin.shownPassageIds === null) {
      return "unchanged";
    }
    await tx
      .update(grimoirePins)
      .set({ shownPassageIds: checked })
      .where(pinOf(user, questId));
    return [questId];
  });
}

export { pinGrimoire, placeGrimoirePin, setGrimoirePinPassages };
