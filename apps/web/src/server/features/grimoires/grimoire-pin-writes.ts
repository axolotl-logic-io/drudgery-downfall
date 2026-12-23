import { and, eq, inArray, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PinEdge } from "@/domain/features/passages/passage-pin-layout.ts";
import {
  GRIMOIRE_ID,
  type GrimoireId,
  type UserId,
} from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  lockedGrimoires,
  lockGrimoires,
} from "@/server/shared/db/grimoire-write-lock.ts";
import { integersById } from "@/server/shared/db/integers-by-id.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { grimoirePins } from "@/server/shared/db/tables/grimoire-pins.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { withPinChange } from "@/util/features/passages/passage-pin-layout.ts";

interface GrimoirePinPlacement {
  readonly questId: GrimoireId;
  readonly target?: GrimoireId | undefined;
  readonly edge?: PinEdge | undefined;
}

type PinWrite = "missing" | "unchanged" | readonly GrimoireId[];

function pinOf(user: UserId, questId: GrimoireId): SQL | undefined {
  return and(eq(grimoirePins.userId, user), eq(grimoirePins.questId, questId));
}

// The quests of ids that are still open to user.
function openGrimoires(
  tx: Transaction,
  user: UserId,
  ids: readonly GrimoireId[],
): SQLWrapper {
  return tx
    .select({ id: quests.id })
    .from(quests)
    .where(and(inArray(quests.id, [...ids]), grimoireOpenTo(user)));
}

interface PinSlot {
  readonly questId: GrimoireId;
  readonly position: number;
  readonly row: number | null;
  // Whether the user sees the pin now.
  readonly open: boolean;
}

// Locks the account, the quests in ids and then all of the user's pins,
// which it answers in order. "missing" unless each of ids is Active, open to
// user and pinned. The account's lock serializes changes to the order.
async function lockPins(
  tx: Transaction,
  user: UserId,
  ids: readonly GrimoireId[],
): Promise<readonly PinSlot[] | "missing"> {
  const quest = lockedGrimoires(tx, user, ids, { strength: "no key update" });
  const visible = tx
    .select({ id: quests.id })
    .from(quests)
    .where(and(grimoireOpenTo(user), eq(quests.status, "active")));
  const rows = await tx
    .with(quest)
    .select({
      questId: grimoirePins.questId,
      position: grimoirePins.position,
      row: grimoirePins.row,
      open: sql<boolean>`${inArray(grimoirePins.questId, visible)}`,
    })
    .from(grimoirePins)
    .where(
      and(
        eq(grimoirePins.userId, user),
        sql`(select count(*) from ${quest} where ${quest.status} = 'active') = ${ids.length}`,
      ),
    )
    .for("no key update", { of: grimoirePins });
  // Another write can move a pin while this one waits, so the order comes
  // from the locked rows.
  const slots = rows
    .map((row) => ({ ...row, questId: GRIMOIRE_ID.parse(row.questId) }))
    .toSorted((one, other) => one.position - other.position);
  const open = new Set(
    slots.filter((slot) => slot.open).map(({ questId }) => questId),
  );
  if (ids.every((id) => open.has(id))) {
    return slots;
  }
  return "missing";
}

interface PinChange {
  readonly id: GrimoireId;
  readonly position: number;
  readonly row: number | null;
}

// The pins that a placement moves. Hidden pins keep their slots.
function changedPins(
  all: readonly PinSlot[],
  { questId, target, edge }: GrimoirePinPlacement,
): readonly PinChange[] {
  const slots = all.filter(({ open }) => open);
  const pins = slots.map(({ questId: id, row }) => ({ id, row }));
  const arranged = withPinChange(pins, {
    kind: "move",
    id: questId,
    target,
    edge,
  });
  if (arranged === pins) {
    return [];
  }

  // An edge move creates new row numbers that stay distinct from rows a
  // hidden pin can bring back.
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
    let nextRow = row;
    if (row !== null) {
      nextRow = row + firstRow;
    }
    if (slot.questId === id && slot.row === nextRow) {
      return [];
    }
    return [{ id, position: slot.position, row: nextRow }];
  });
}

async function changeGrimoirePin(
  user: UserId,
  write: (tx: Transaction) => Promise<PinWrite>,
): Promise<PinResult> {
  const outcome = await writeTransaction("changeGrimoirePin", write);
  if (typeof outcome === "string") {
    return outcome;
  }
  expireReads({ accounts: [user], quests: outcome });
  return "saved";
}

// Locks the account and the quest, then runs one statement that selects
// whether it found what it changes and whether it changed it. Quest locking
// keeps membership, status and passage moves stable while that statement
// checks them.
function writeGrimoirePin(
  user: UserId,
  questId: GrimoireId,
  statement: (tx: Transaction) => SQL,
): Promise<PinResult> {
  return changeGrimoirePin(user, async (tx) => {
    const locked = await lockGrimoires(tx, user, [questId], {
      active: [questId],
      strength: "no key update",
    });
    if (locked === "missing") {
      return "missing";
    }
    const { rows } = await tx.execute<{ found: boolean; saved: boolean }>(
      statement(tx),
    );
    if (rows[0]?.found !== true) {
      return "missing";
    }
    if (rows[0].saved) {
      return [questId];
    }
    return "unchanged";
  });
}

function pinGrimoire(
  user: UserId,
  questId: GrimoireId,
  shouldBePinned: boolean,
): Promise<PinResult> {
  return writeGrimoirePin(user, questId, (tx) => {
    let change: SQL;
    if (shouldBePinned) {
      // The account's lock keeps another pin from taking this place.
      change = sql`
        insert into library_pins (user_id, quest_id, position)
        select ${user}::uuid, id, (
          select coalesce(max(position), -1) + 1
          from library_pins where user_id = ${user}
        )
        from quest
        on conflict (user_id, quest_id) do nothing
        returning quest_id
      `;
    } else {
      change = sql`
        delete from library_pins
        where user_id = ${user} and quest_id = (select id from quest)
        returning quest_id
      `;
    }
    return sql`
      with quest as (${openGrimoires(tx, user, [questId])}),
      saved as (${change})
      select exists (select from quest) as found,
        exists (select from saved) as saved
    `;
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
  return changeGrimoirePin(user, async (tx) => {
    const slots = await lockPins(tx, user, ids);
    if (slots === "missing") {
      return "missing";
    }
    const changes = changedPins(slots, placement);
    const open = openGrimoires(tx, user, ids);
    if (changes.length === 0) {
      const { rows } = await tx.execute(open.getSQL());
      if (rows.length < ids.length) {
        return "missing";
      }
      return "unchanged";
    }
    const changed = changes.map(({ id }) => id);
    const saved = await tx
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
        and(
          eq(grimoirePins.userId, user),
          inArray(grimoirePins.questId, changed),
          sql`(select count(*) from ${open} as open_quest) = ${ids.length}`,
        ),
      )
      .returning({ questId: grimoirePins.questId });
    if (saved.length === 0) {
      return "missing";
    }
    return changed;
  });
}

// Saves an ordered selection of passages, or follows the grimoire's pins
// when passed null. A selection containing a missing passage changes nothing.
function setGrimoirePinPassages(
  user: UserId,
  questId: GrimoireId,
  listIds: readonly PassageId[] | null,
): Promise<PinResult> {
  let chosen: PassageId[] | null = null;
  if (listIds !== null) {
    chosen = [...new Set(listIds)];
  }
  const selection = sql`${sql.param(chosen)}::uuid[]`;
  return writeGrimoirePin(
    user,
    questId,
    (tx) => sql`
      with pin as (
        select quest_id from library_pins
        where ${pinOf(user, questId)}
          and quest_id in (${openGrimoires(tx, user, [questId])})
          and cardinality(coalesce(${selection}, '{}')) = (
            select count(*) from lists
            where quest_id = ${questId} and id = any(${selection})
          )
      ),
      saved as (
        update library_pins set shown_list_ids = ${selection}
        where user_id = ${user} and quest_id = (select quest_id from pin)
          and shown_list_ids is distinct from ${selection}
        returning quest_id
      )
      select exists (select from pin) as found,
        exists (select from saved) as saved
    `,
  );
}

export { pinGrimoire, placeGrimoirePin, setGrimoirePinPassages };
