import type { GoalId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { LIST_PASSAGE_KINDS } from "@/shared/constants/passages.ts";

/** Gives a new goal its collections, which start empty. */
async function fillNewGoal(tx: Transaction, goalId: GoalId): Promise<void> {
  await tx
    .insert(passages)
    .values(LIST_PASSAGE_KINDS.map((type, position) => ({ goalId, type, position })));
}

export { fillNewGoal };
