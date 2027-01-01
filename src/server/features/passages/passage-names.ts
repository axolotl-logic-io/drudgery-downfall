import { and, eq, ne, not, type SQL, sql } from "drizzle-orm";
import type { PassageId, PassageNameConflict } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { nameKey } from "@/server/shared/db/name-key.ts";
import { isShownKind } from "@/server/shared/db/owner-scope.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { PASSAGE_WORD_MAX } from "@/shared/constants/passages.ts";

const SPACE_AND_ID_LENGTH = 37;

/**
 * The part of the goal that already has the name. A part that the site no longer
 * shows gives the name up: its ID goes after it, because names are unique.
 */
async function nameConflict(
  tx: Transaction,
  goalId: GoalId,
  name: string | SQL,
  except?: PassageId,
): Promise<PassageNameConflict | undefined> {
  const hasName = and(eq(passages.goalId, goalId), eq(nameKey(passages.name), nameKey(name)));
  const kept = sql`left(${passages.name}, ${PASSAGE_WORD_MAX - SPACE_AND_ID_LENGTH})`;
  const renamed = tx.$with("renamed").as(
    tx
      .update(passages)
      .set({ name: sql`${kept} || ' ' || ${passages.id}` })
      .where(and(hasName, not(isShownKind())))
      .returning({ id: passages.id }),
  );
  const [taken] = await tx
    .with(renamed)
    .select({ goalName: goals.name, passageName: sql<string>`${passages.name}` })
    .from(passages)
    .innerJoin(goals, eq(goals.id, passages.goalId))
    .where(and(hasName, isShownKind(), except === undefined ? undefined : ne(passages.id, except)));
  return taken && { kind: "name-taken", ...taken };
}

export { nameConflict };
