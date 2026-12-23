// Which passages a grimoire pins and how they are arranged on its Overview.
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type {
  PassagePin,
  PinEdge,
} from "@/domain/features/passages/passage-pin-layout.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  lockedGrimoires,
  lockGrimoires,
} from "@/server/shared/db/grimoire-write-lock.ts";
import { integersById } from "@/server/shared/db/integers-by-id.ts";
import { passageOpenTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { withPinChange } from "@/util/features/passages/passage-pin-layout.ts";

type PinOutcome = "saved" | "unchanged" | "missing";

// Runs a pin change in a transaction, and expires the grimoire's reads when it
// changed the grimoire's passages. "missing" or "unchanged" can mean that the
// page is out of date, so user's reads expire to show what is there now.
async function changePins(
  name: string,
  user: UserId,
  grimoireId: GrimoireId,
  change: (tx: Transaction) => Promise<PinOutcome>,
): Promise<PinOutcome> {
  const outcome = await writeTransaction(name, change);
  if (outcome === "saved") {
    expireReads({ grimoires: [grimoireId] });
  } else {
    expireReads({ accounts: [user] });
  }
  return outcome;
}

// Pins the passage after the grimoire's other pinned passages, or unpins it.
// Pinning a pinned passage or unpinning an unpinned one leaves it as it is.
// "missing" when the passage isn't in a grimoire open to user.
function pinPassage(
  user: UserId,
  grimoireId: GrimoireId,
  passageId: PassageId,
  shouldPin: boolean,
): Promise<PinOutcome> {
  return changePins("pinPassage", user, grimoireId, async (tx) => {
    if ((await lockGrimoires(tx, user, [grimoireId])) === "missing") {
      return "missing";
    }
    let pinnedPosition = sql`null`;
    if (shouldPin) {
      // The grimoire's lock keeps another pin from taking this place.
      pinnedPosition = sql`(
        select coalesce(max(pinned_position), -1) + 1
        from passages where grimoire_id = ${grimoireId}
      )`;
    }
    const found = tx
      .select({ id: passages.id, pinnedPosition: passages.pinnedPosition })
      .from(passages)
      .where(
        and(
          eq(passages.grimoireId, grimoireId),
          eq(passages.id, passageId),
          passageOpenTo(user),
        ),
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
      return "missing";
    }
    if (row.saved) {
      return "saved";
    }
    return "unchanged";
  });
}

// Locks the account, the grimoire and its passages, and answers its pinned
// passages in order. Empty when the grimoire isn't open to user.
async function lockPins(
  tx: Transaction,
  user: UserId,
  grimoireId: GrimoireId,
): Promise<readonly PassagePin[]> {
  const grimoire = lockedGrimoires(tx, user, [grimoireId]);
  // Every passage is locked, not only the pinned ones, because another write
  // can pin one while this one waits.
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
      (one, other) =>
        one.pinnedPosition - other.pinnedPosition ||
        one.position - other.position,
    )
    .map(({ id, row }) => ({ id, row }));
}

// Places a pinned passage at an edge of the target, or, without an edge,
// reorders it before the target (last when the target is omitted).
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
): Promise<PinOutcome> {
  return changePins("placePinnedPassage", user, grimoireId, async (tx) => {
    const pins = await lockPins(tx, user, grimoireId);
    const ids = pins.map(({ id }) => id);
    if (
      !ids.includes(passageId) ||
      (target !== undefined && !ids.includes(target))
    ) {
      return "missing";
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
      const still = await tx
        .select({ id: passages.id })
        .from(passages)
        .where(open);
      if (still.length === 0) {
        return "missing";
      }
      return "unchanged";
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
      return "missing";
    }
    return "saved";
  });
}

export { pinPassage, placePinnedPassage };
