import { sql } from "drizzle-orm";
import { PASSAGE_ID, type PassageId } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { LIST_PASSAGE_KINDS } from "@/shared/constants/passages.ts";

const PINNED_AT_FIRST: ReadonlySet<string> = new Set(["habit", "task"]);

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
    tally: PASSAGE_ID.parse(crypto.randomUUID()),
  } satisfies Record<(typeof LIST_PASSAGE_KINDS)[number], PassageId>;
  const collections = tx.insert(passages).values(
    LIST_PASSAGE_KINDS.map((type, position) => ({
      id: ids[type],
      goalId,
      type,
      position,
      pinnedPosition: PINNED_AT_FIRST.has(type) ? position : null,
    })),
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
        recurring: true,
        recurringSince: sql`now()`,
      })),
    );
}

export { fillNewGoal };
