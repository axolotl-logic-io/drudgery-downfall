import { and, eq, type SQLWrapper, sql } from "drizzle-orm";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { AccountLock } from "@/server/shared/db/account-write-lock.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import type { PassageAddress } from "@/server/shared/db/goal-write-lock.ts";
import { goalOwnedBy, zoteroPassageOwnedBy } from "@/server/shared/db/owner-scope.ts";
import type { Row } from "@/server/shared/db/read-rows.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { zoteroPassages } from "@/server/shared/db/tables/zotero.ts";

type GoalLock = Exclude<AccountLock, "key share">;

const LOCKED_PASSAGE_FIELDS = {
  collectionName: zoteroPassages.collectionName,
  customName: zoteroPassages.customName,
  heldSince: sql<string | null>`${zoteroPassages.syncStartedAt}::text`,
} as const;
type LockedPassage = Row<typeof LOCKED_PASSAGE_FIELDS>;

function lockingOwnedGoal(
  tx: Transaction,
  owner: UserId,
  goalId: GoalId,
  strength: GoalLock,
): SQLWrapper & PromiseLike<{ readonly id: string }[]> {
  return tx
    .select({ id: goals.id })
    .from(goals)
    .where(and(eq(goals.id, goalId), goalOwnedBy(owner)))
    .for(strength);
}

async function lockOwnedGoal(
  tx: Transaction,
  owner: UserId,
  goalId: GoalId,
  strength: GoalLock,
): Promise<{ readonly id: string } | undefined> {
  const [goal] = await lockingOwnedGoal(tx, owner, goalId, strength);
  return goal;
}

async function lockOwnedZoteroPassage(
  tx: Transaction,
  owner: UserId,
  { goalId, passageId }: PassageAddress,
  strength: GoalLock,
): Promise<LockedPassage | undefined> {
  const goal = lockingOwnedGoal(tx, owner, goalId, strength);
  const [passage] = await tx
    .select(LOCKED_PASSAGE_FIELDS)
    .from(zoteroPassages)
    .where(
      and(
        eq(zoteroPassages.passageId, passageId),
        sql`${zoteroPassages.goalId} = any(array${goal})`,
        zoteroPassageOwnedBy(owner),
      ),
    )
    .for("no key update");
  return passage;
}

export { lockOwnedGoal, lockOwnedZoteroPassage };
