// Which lists a quest pins and how they are arranged on its Overview.
import { and, asc, desc, eq, isNotNull } from "drizzle-orm";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import { PASSAGE_ID, type PassageId } from "@/domain/passages/passage.ts";
import type {
  PassagePin,
  PinEdge,
} from "@/domain/passages/passage-pin-layout.ts";
import type { Transaction } from "@/server/db/shared/client.ts";
import { lockGrimoires } from "@/server/db/shared/grimoire-write-lock.ts";
import { integersById } from "@/server/db/shared/integers-by-id.ts";
import { passageOpenTo } from "@/server/db/shared/owner-scope.ts";
import { expireReads } from "@/server/db/shared/read-cache.ts";
import { writeTransaction } from "@/server/db/shared/write-transaction.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { withPinChange } from "@/shared/rules/passages/passage-pin-layout.ts";

// The next list position in a locked quest. Its first list starts pinned.
async function arrivingPassagePlacement(
  tx: Transaction,
  questId: GrimoireId,
): Promise<{ readonly position: number; readonly pinnedPosition: 0 | null }> {
  const [last] = await tx
    .select({ position: passages.position })
    .from(passages)
    .where(eq(passages.questId, questId))
    .orderBy(desc(passages.position))
    .limit(1);
  if (last === undefined) {
    return { position: 0, pinnedPosition: 0 };
  }
  return { position: last.position + 1, pinnedPosition: null };
}

interface GrimoirePassages {
  readonly ids: ReadonlySet<PassageId>;
  // The pinned lists, in order.
  readonly pins: readonly PassagePin[];
  // The place after the last pinned list.
  readonly nextPinnedPosition: number;
}

// Runs change on the quest's lists once the quest is locked against other
// pin changes, and expires the quest's reads when it changed them.
// "missing" when the quest isn't open to user.
async function changePins(
  name: string,
  user: UserId,
  questId: GrimoireId,
  change: (
    tx: Transaction,
    lists: GrimoirePassages,
  ) => Promise<"saved" | "unchanged" | "missing">,
): Promise<"saved" | "unchanged" | "missing"> {
  const outcome = await writeTransaction(name, async (tx) => {
    if ((await lockGrimoires(tx, user, [questId])) === "missing") {
      return "missing";
    }
    const rows = await tx
      .select({
        id: passages.id,
        pinnedPosition: passages.pinnedPosition,
        row: passages.pinnedRow,
      })
      .from(passages)
      .where(and(eq(passages.questId, questId), passageOpenTo(user)))
      .orderBy(asc(passages.pinnedPosition), asc(passages.position));
    const ids = new Set<PassageId>();
    const pins: PassagePin[] = [];
    let nextPinnedPosition = 0;
    for (const { id: saved, pinnedPosition, row } of rows) {
      const id = PASSAGE_ID.parse(saved);
      ids.add(id);
      if (pinnedPosition === null) {
        continue;
      }
      pins.push({ id, row });
      nextPinnedPosition = pinnedPosition + 1;
    }
    return await change(tx, { ids, pins, nextPinnedPosition });
  });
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
): Promise<"saved" | "unchanged" | "missing"> {
  return changePins("pinList", user, questId, async (tx, lists) => {
    if (!lists.ids.has(listId)) {
      return "missing";
    }
    if (lists.pins.some(({ id }) => id === listId) === shouldPin) {
      return "unchanged";
    }
    let pinnedPosition: number | null = null;
    if (shouldPin) {
      pinnedPosition = lists.nextPinnedPosition;
    }
    await tx
      .update(passages)
      .set({ pinnedPosition, pinnedRow: null })
      .where(and(eq(passages.questId, questId), eq(passages.id, listId)));
    return "saved";
  });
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
): Promise<"saved" | "unchanged" | "missing"> {
  return changePins("placePinnedList", user, questId, async (tx, { pins }) => {
    const ids = new Set(pins.map(({ id }) => id));
    if (!ids.has(listId) || (target !== undefined && !ids.has(target))) {
      return "missing";
    }
    const arranged = withPinChange(pins, {
      kind: "move",
      id: listId,
      target,
      edge,
    });
    if (arranged === pins) {
      return "unchanged";
    }
    await tx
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
      .where(
        and(eq(passages.questId, questId), isNotNull(passages.pinnedPosition)),
      );
    return "saved";
  });
}

export { arrivingPassagePlacement, pinPassage, placePinnedPassage };
