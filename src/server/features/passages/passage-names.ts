import { and, eq, ne, type SQL, type SQLWrapper, sql } from "drizzle-orm";
import type { PassageId, PassageNameConflict } from "@/domain/features/passages/passage.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { nameKey } from "@/server/shared/db/name-key.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

type NameConflict = Omit<PassageNameConflict, "kind">;

function nameConflict(
  tx: Transaction,
  goalId: GoalId,
  name: string | SQL,
  except?: PassageId,
): SQLWrapper {
  const otherPassage: ReturnType<typeof ne> | undefined =
    except === undefined ? undefined : ne(passages.id, except);
  return tx
    .select({
      goalName: sql`${goals.name}`.as("goalName"),
      passageName: sql<string>`${passages.name}`.as("passageName"),
    })
    .from(passages)
    .innerJoin(goals, eq(goals.id, passages.goalId))
    .where(
      and(eq(passages.goalId, goalId), eq(nameKey(passages.name), nameKey(name)), otherPassage),
    );
}

export type { NameConflict };
export { nameConflict };
