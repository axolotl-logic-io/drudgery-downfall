import { and, eq, inArray, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { PinEdge } from "@/domain/features/passages/passage-pin-layout.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { PinResult } from "@/domain/shared/pins.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  lockedGrimoires,
  lockGrimoires,
} from "@/server/shared/db/grimoire-write-lock.ts";
import { integersById } from "@/server/shared/db/integers-by-id.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { grimoirePins } from "@/server/shared/db/tables/grimoire-pins.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { withPinChange } from "@/util/features/passages/passage-pin-layout.ts";

interface GrimoirePinPlacement {
  readonly grimoireId: GrimoireId;
  readonly target?: GrimoireId | undefined;
  readonly edge?: PinEdge | undefined;
}

type PinWrite = "missing" | "unchanged" | readonly GrimoireId[];

function pinOf(user: UserId, grimoireId: GrimoireId): SQL | undefined {
  return and(
    eq(grimoirePins.userId, user),
    eq(grimoirePins.grimoireId, grimoireId),
  );
}

// The grimoires of ids that are still open to user.
function openGrimoires(
  tx: Transaction,
  user: UserId,
  ids: readonly GrimoireId[],
): SQLWrapper {
  return tx
    .select({ id: grimoires.id })
    .from(grimoires)
    .where(and(inArray(grimoires.id, [...ids]), grimoireOpenTo(user)));
}

const PIN_FIELDS = {
  grimoireId: grimoirePins.grimoireId,
  position: grimoirePins.position,
  row: grimoirePins.row,
} as const;
type PinSlot = Row<typeof PIN_FIELDS> & {
  // Whether the user sees the pin now.
  readonly open: boolean;
};

// Locks the account, the grimoires in ids and then all of the user's pins,
// which it answers in order. "missing" unless each of ids is Active, open to
// user and pinned. The account's lock serializes changes to the order.
async function lockPins(
  tx: Transaction,
  user: UserId,
  ids: readonly GrimoireId[],
): Promise<readonly PinSlot[] | "missing"> {
  const grimoire = lockedGrimoires(tx, user, ids, {
    strength: "no key update",
  });
  const visible = tx
    .select({ id: grimoires.id })
    .from(grimoires)
    .where(and(grimoireOpenTo(user), eq(grimoires.status, "active")));
  const rows = await tx
    .with(grimoire)
    .select({
      ...PIN_FIELDS,
      open: sql<boolean>`${inArray(grimoirePins.grimoireId, visible)}`,
    })
    .from(grimoirePins)
    .where(
      and(
        eq(grimoirePins.userId, user),
        sql`(select count(*) from ${grimoire} where ${grimoire.status} = 'active') = ${ids.length}`,
      ),
    )
    .for("no key update", { of: grimoirePins });
  // Another write can move a pin while this one waits, so the order comes
  // from the locked rows.
  const slots = rows.toSorted((one, other) => one.position - other.position);
  const open = new Set(
    slots.filter((slot) => slot.open).map(({ grimoireId }) => grimoireId),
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
    const nextRow = row === null ? row : row + firstRow;
    if (slot.grimoireId === id && slot.row === nextRow) {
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
    if (outcome === "missing") {
      // The grimoire or a pin beside it has gone, so the user's page is out of
      // date.
      expireReads({ accounts: [user] });
    }
    return outcome;
  }
  expireReads({ accounts: [user], grimoires: outcome });
  return "saved";
}

// Locks the account and the grimoire, then runs one statement that selects
// whether it found what it changes and whether it changed it. Grimoire locking
// keeps membership, status and passage moves stable while that statement checks
// them.
function writeGrimoirePin(
  user: UserId,
  grimoireId: GrimoireId,
  statement: (tx: Transaction) => SQL,
): Promise<PinResult> {
  return changeGrimoirePin(user, async (tx) => {
    const locked = await lockGrimoires(tx, user, [grimoireId], {
      active: [grimoireId],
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
      return [grimoireId];
    }
    return "unchanged";
  });
}

function pinGrimoire(
  user: UserId,
  grimoireId: GrimoireId,
  shouldBePinned: boolean,
): Promise<PinResult> {
  return writeGrimoirePin(user, grimoireId, (tx) => {
    let change: SQL;
    if (shouldBePinned) {
      // The account's lock keeps another pin from taking this place.
      change = sql`
        insert into grimoire_pins (user_id, grimoire_id, position)
        select ${user}::uuid, id, (
          select coalesce(max(position), -1) + 1
          from grimoire_pins where user_id = ${user}
        )
        from grimoire
        on conflict (user_id, grimoire_id) do nothing
        returning grimoire_id
      `;
    } else {
      change = sql`
        delete from grimoire_pins
        where user_id = ${user} and grimoire_id = (select id from grimoire)
        returning grimoire_id
      `;
    }
    return sql`
      with grimoire as (${openGrimoires(tx, user, [grimoireId])}),
      saved as (${change})
      select exists (select from grimoire) as found,
        exists (select from saved) as saved
    `;
  });
}

// Without an edge, places the pin before its target, or last if omitted.
function placeGrimoirePin(
  user: UserId,
  placement: GrimoirePinPlacement,
): Promise<PinResult> {
  const { grimoireId, target, edge } = placement;
  if (edge !== undefined && target === undefined) {
    return Promise.resolve("missing");
  }
  const ids = [grimoireId];
  if (target !== undefined && target !== grimoireId) {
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
          inArray(grimoirePins.grimoireId, changed),
          sql`(select count(*) from ${open} as open_grimoire) = ${ids.length}`,
        ),
      )
      .returning({ grimoireId: grimoirePins.grimoireId });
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
  grimoireId: GrimoireId,
  passageIds: readonly PassageId[] | null,
): Promise<PinResult> {
  const chosen: PassageId[] | null =
    passageIds === null ? null : [...new Set(passageIds)];
  const selection = sql`${sql.param(chosen)}::uuid[]`;
  return writeGrimoirePin(
    user,
    grimoireId,
    (tx) => sql`
      with pin as (
        select grimoire_id from grimoire_pins
        where ${pinOf(user, grimoireId)}
          and grimoire_id in (${openGrimoires(tx, user, [grimoireId])})
          and cardinality(coalesce(${selection}, '{}')) = (
            select count(*) from passages
            where grimoire_id = ${grimoireId} and id = any(${selection})
          )
      ),
      saved as (
        update grimoire_pins set shown_passage_ids = ${selection}
        where user_id = ${user} and grimoire_id = (select grimoire_id from pin)
          and shown_passage_ids is distinct from ${selection}
        returning grimoire_id
      )
      select exists (select from pin) as found,
        exists (select from saved) as saved
    `,
  );
}

export { pinGrimoire, placeGrimoirePin, setGrimoirePinPassages };
