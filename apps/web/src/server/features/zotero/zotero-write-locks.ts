// The locks that the owner's writes to a Zotero List passage take: the quest
// first, then the list, and then its references and notes.

import { and, eq, type SQLWrapper } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  grimoireOwnedBy,
  zoteroPassageOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { zoteroPassages } from "@/server/shared/db/tables/zotero.ts";

// The query that locks the owner's quest until tx finishes: its id, or no
// row when it isn't theirs.
function lockingOwnedGrimoire(
  tx: Transaction,
  owner: UserId,
  questId: GrimoireId,
): SQLWrapper & PromiseLike<{ readonly id: string }[]> {
  return tx
    .select({ id: quests.id })
    .from(quests)
    .where(and(eq(quests.id, questId), grimoireOwnedBy(owner)))
    .for("update");
}

// Locks the owner's quest until tx finishes. "missing" when it isn't theirs.
async function lockOwnedGrimoire(
  tx: Transaction,
  owner: UserId,
  questId: GrimoireId,
): Promise<"locked" | "missing"> {
  const [quest] = await lockingOwnedGrimoire(tx, owner, questId);
  if (quest === undefined) {
    return "missing";
  }
  return "locked";
}

// Locks the owner's list until tx finishes: its row, or undefined when it
// isn't theirs. Members' edits still get in: they take a key share of the
// list before a reference that this write may be waiting for.
async function lockOwnedZoteroPassage(
  tx: Transaction,
  owner: UserId,
  questId: GrimoireId,
  listId: PassageId,
): Promise<typeof zoteroPassages.$inferSelect | undefined> {
  const [row] = await tx
    .select()
    .from(zoteroPassages)
    .where(
      and(
        eq(zoteroPassages.listId, listId),
        eq(zoteroPassages.questId, questId),
        zoteroPassageOwnedBy(owner),
      ),
    )
    .for("no key update");
  return row;
}

export { lockingOwnedGrimoire, lockOwnedGrimoire, lockOwnedZoteroPassage };
