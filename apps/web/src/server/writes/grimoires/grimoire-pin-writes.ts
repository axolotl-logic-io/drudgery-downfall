import { and, asc, eq, inArray, max, sql } from "drizzle-orm";
import { GRIMOIRE_ID, type GrimoireId, type UserId } from "@/domain/ids.ts";
import type { PassageId } from "@/domain/passages/passage.ts";
import type { PinEdge } from "@/domain/passages/passage-pin-layout.ts";
import type { PinResult } from "@/domain/pins.ts";
import {
  inTransaction,
  type Transaction,
} from "@/server/infrastructure/db/client.ts";
import { lockPassageGrimoires } from "@/server/infrastructure/db/grimoire-write-lock.ts";
import { grimoireOpenTo } from "@/server/infrastructure/db/owner-scope.ts";
import { expireReads } from "@/server/infrastructure/db/read-cache.ts";
import { grimoirePins } from "@/server/infrastructure/db/tables/grimoire-pins.ts";
import { quests } from "@/server/infrastructure/db/tables/grimoires.ts";
import { passages } from "@/server/infrastructure/db/tables/passages.ts";
import { users } from "@/server/infrastructure/db/tables/users.ts";
import { withAppErrors } from "@/server/infrastructure/errors/to-app-error.ts";
import { withPinChange } from "@/shared/rules/passages/passage-pin-layout.ts";

interface GrimoirePinPlacement {
  readonly questId: GrimoireId;
  readonly target?: GrimoireId | undefined;
  readonly edge?: PinEdge | undefined;
}

type PinWrite = "missing" | "unchanged" | readonly GrimoireId[];

// Appends a pin under the same account lock used by Life creation.
async function appendGrimoirePin(
  tx: Transaction,
  user: UserId,
  questId: GrimoireId,
): Promise<void> {
  const [last] = await tx
    .select({ position: max(grimoirePins.position) })
    .from(grimoirePins)
    .where(eq(grimoirePins.userId, user));
  await tx.insert(grimoirePins).values({
    userId: user,
    questId,
    position: (last?.position ?? -1) + 1,
  });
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
  const positions = sql.join(
    changes.map(
      ({ id, position }) => sql`when ${id}::uuid then ${position}::integer`,
    ),
    sql` `,
  );
  const rows = sql.join(
    changes.map(({ id, row }) => sql`when ${id}::uuid then ${row}::integer`),
    sql` `,
  );
  await tx
    .update(grimoirePins)
    .set({
      position: sql`case ${grimoirePins.questId} ${positions} end`,
      row: sql`case ${grimoirePins.questId} ${rows} end`,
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
  const outcome = await withAppErrors("changeGrimoirePin", () =>
    inTransaction(async (tx): Promise<PinWrite> => {
      const [account] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.id, user))
        .for("no key update");
      if (account === undefined) {
        return "missing";
      }
      const locked = await lockPassageGrimoires(tx, user, ids);
      if (
        locked.length !== ids.length ||
        locked.some(({ status }) => status !== "active")
      ) {
        return "missing";
      }
      return await write(tx);
    }),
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
    const here = and(
      eq(grimoirePins.userId, user),
      eq(grimoirePins.questId, questId),
    );
    const [pin] = await tx
      .select({ id: grimoirePins.questId })
      .from(grimoirePins)
      .where(here);
    const isPinned = pin !== undefined;
    if (isPinned === shouldBePinned) {
      return "unchanged";
    }
    if (shouldBePinned) {
      await appendGrimoirePin(tx, user, questId);
    } else {
      await tx.delete(grimoirePins).where(here);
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
    const here = and(
      eq(grimoirePins.userId, user),
      eq(grimoirePins.questId, questId),
    );
    const [pin] = await tx
      .select({ shownPassageIds: grimoirePins.shownPassageIds })
      .from(grimoirePins)
      .where(here);
    if (pin === undefined) {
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
    await tx.update(grimoirePins).set({ shownPassageIds: checked }).where(here);
    return [questId];
  });
}

export { pinGrimoire, placeGrimoirePin, setGrimoirePinPassages };
