import { sql } from "drizzle-orm";
import { PASSAGE_ID, type PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { LIST_PASSAGE_KINDS } from "@/shared/constants/passages.ts";
import { NO_DAYS } from "@/shared/constants/schedules.ts";

/**
 * Gives a new goal its collections and its first habits. The person didn't
 * add those habits, so they earn nothing. The goal's next task number must
 * already come after them.
 */
async function fillNewGoal(
  tx: Transaction,
  goalId: GoalId,
  habits: readonly string[],
): Promise<void> {
  const ids = {
    habit: PASSAGE_ID.parse(crypto.randomUUID()),
    task: PASSAGE_ID.parse(crypto.randomUUID()),
  } satisfies Record<(typeof LIST_PASSAGE_KINDS)[number], PassageId>;
  const collections = tx
    .insert(passages)
    .values(
      LIST_PASSAGE_KINDS.map((type, position) => ({ id: ids[type], goalId, type, position })),
    );
  if (habits.length === 0) {
    await collections;
    return;
  }
  const added = tx.$with("collections").as(collections.returning({ id: passages.id }));
  await tx
    .with(added)
    .insert(tasks)
    .values(
      habits.map((text, position) => ({
        goalId,
        passageId: ids.habit,
        text,
        position,
        taskNumber: position + 1,
        days: [...NO_DAYS],
        recurring: true,
        recurringSince: sql`now()`,
      })),
    );
}

export { fillNewGoal };
