// The locks that the owner's writes to a Zotero List passage take: the quest
// first, then the list, and then its references.

import { and, eq, type SQLWrapper, sql } from "drizzle-orm";
import type { PassageId } from "@/domain/features/passages/passage.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import {
  grimoireOwnedBy,
  zoteroPassageOwnedBy,
} from "@/server/shared/db/owner-scope.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { zoteroPassages } from "@/server/shared/db/tables/zotero.ts";

interface PassageAddress {
  readonly questId: GrimoireId;
  readonly listId: PassageId;
}

const LOCKED_PASSAGE_FIELDS = {
  collectionName: zoteroPassages.collectionName,
  customName: zoteroPassages.customName,
  // When a sync took hold of it, as text in full precision.
  heldSince: sql<string | null>`${zoteroPassages.syncStartedAt}::text`,
} as const;
type LockedPassage = Row<typeof LOCKED_PASSAGE_FIELDS>;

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

// Locks the owner's quest, which every change of a list's name locks, and
// then the list, until tx finishes. Undefined when the list isn't theirs.
async function lockOwnedZoteroPassage(
  tx: Transaction,
  owner: UserId,
  { questId, listId }: PassageAddress,
): Promise<LockedPassage | undefined> {
  const quest = lockingOwnedGrimoire(tx, owner, questId);
  const [passage] = await tx
    .select(LOCKED_PASSAGE_FIELDS)
    .from(zoteroPassages)
    .where(
      and(
        eq(zoteroPassages.listId, listId),
        sql`${zoteroPassages.questId} = any(array${quest})`,
        zoteroPassageOwnedBy(owner),
      ),
    )
    .for("no key update");
  return passage;
}

export type { PassageAddress };
export { lockingOwnedGrimoire, lockOwnedGrimoire, lockOwnedZoteroPassage };
