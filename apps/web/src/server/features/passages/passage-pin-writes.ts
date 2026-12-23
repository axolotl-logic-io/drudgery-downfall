// Which lists a quest pins and how they are arranged on its Overview.
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import {
  PASSAGE_ID,
  type PassageId,
} from "@/domain/features/passages/passage.ts";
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

// Runs a pin change in a transaction, and expires the quest's reads when it
// changed the quest's lists.
async function changePins(
  name: string,
  questId: GrimoireId,
  change: (tx: Transaction) => Promise<PinOutcome>,
): Promise<PinOutcome> {
  const outcome = await writeTransaction(name, change);
  if (outcome === "saved") {
    expireReads({ quests: [questId] });
  }
  return outcome;
}

// Pins the list after the quest's other pinned lists, or unpins it.
// Pinning a pinned list or unpinning an unpinned one leaves it as it is.
// "missing" when the list isn't in a quest open to user.
function pinPassage(
  user: UserId,
  questId: GrimoireId,
  listId: PassageId,
  shouldPin: boolean,
): Promise<PinOutcome> {
  return changePins("pinList", questId, async (tx) => {
    if ((await lockGrimoires(tx, user, [questId])) === "missing") {
      return "missing";
    }
    let pinnedPosition = sql`null`;
    if (shouldPin) {
      // The quest's lock keeps another pin from taking this place.
      pinnedPosition = sql`(
        select coalesce(max(pinned_position), -1) + 1
        from lists where quest_id = ${questId}
      )`;
    }
    const found = tx
      .select({ id: passages.id, pinnedPosition: passages.pinnedPosition })
      .from(passages)
      .where(
        and(
          eq(passages.questId, questId),
          eq(passages.id, listId),
          passageOpenTo(user),
        ),
      );
    const { rows } = await tx.execute<{ saved: boolean }>(sql`
      with list as (${found}),
      saved as (
        update lists set pinned_position = ${pinnedPosition}, pinned_row = null
        where id = (
          select id from list
          where (pinned_position is not null) <> ${shouldPin}::boolean
        )
        returning id
      )
      select exists (select from saved) as saved from list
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

// Locks the account, the quest and its lists, and answers its pinned lists
// in order. Empty when the quest isn't open to user.
async function lockPins(
  tx: Transaction,
  user: UserId,
  questId: GrimoireId,
): Promise<readonly PassagePin[]> {
  const quest = lockedGrimoires(tx, user, [questId]);
  // Every list is locked, not only the pinned ones, because another write
  // can pin one while this one waits.
  const rows = await tx
    .with(quest)
    .select({
      id: passages.id,
      position: passages.position,
      pinnedPosition: passages.pinnedPosition,
      row: passages.pinnedRow,
    })
    .from(passages)
    .where(sql`${passages.questId} = any(array(select id from ${quest}))`)
    .orderBy(asc(passages.id))
    .for("no key update", { of: passages });
  return rows
    .flatMap(({ id, position, pinnedPosition, row }) => {
      if (pinnedPosition === null) {
        return [];
      }
      return [{ id: PASSAGE_ID.parse(id), position, pinnedPosition, row }];
    })
    .toSorted(
      (one, other) =>
        one.pinnedPosition - other.pinnedPosition ||
        one.position - other.position,
    )
    .map(({ id, row }) => ({ id, row }));
}

// Places a pinned list at an edge of the target, or, without an edge,
// reorders it before the target (last when the target is omitted).
function placePinnedPassage(
  user: UserId,
  questId: GrimoireId,
  {
    listId,
    target,
    edge,
  }: {
    readonly listId: PassageId;
    readonly target?: PassageId | undefined;
    readonly edge?: PinEdge | undefined;
  },
): Promise<PinOutcome> {
  return changePins("placePinnedList", questId, async (tx) => {
    const pins = await lockPins(tx, user, questId);
    const ids = pins.map(({ id }) => id);
    if (
      !ids.includes(listId) ||
      (target !== undefined && !ids.includes(target))
    ) {
      return "missing";
    }
    const arranged = withPinChange(pins, {
      kind: "move",
      id: listId,
      target,
      edge,
    });
    const open = and(
      eq(passages.questId, questId),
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
