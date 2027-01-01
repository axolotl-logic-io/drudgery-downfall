import { and, eq, gt, lte, type SQL, sql, type WithSubquery } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { EssayWords } from "@/domain/features/health/health.ts";
import { changeDay, dayHigh, dayTotal } from "@/server/features/essays/word-gains.ts";
import { ME } from "@/server/features/health/account-parts.ts";
import { inOpenGoal, OPEN_GOALS } from "@/server/shared/db/open-goals.ts";
import type { UserRef } from "@/server/shared/db/owner-scope.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import { isAnyOf, type StatementPart, statementPart } from "@/server/shared/db/statement-part.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

const GOAL: typeof OPEN_GOALS.columns = OPEN_GOALS.columns;

const CHANGE_FIELDS = {
  id: essayWordChanges.id,
  essay: essayWordChanges.essayId,
  userId: essayWordChanges.userId,
  at: essayWordChanges.at,
  kind: essayWordChanges.kind,
  endsChange: essayWordChanges.endsChange,
  active: sql<boolean>`${GOAL.status} = 'active'`,
  day: changeDay(GOAL.timeZone),
  total: dayTotal(GOAL.timeZone),
} as const;

const CHANGES: StatementPart<typeof CHANGE_FIELDS> = statementPart("changes", CHANGE_FIELDS);

const CHANGE: typeof CHANGES.columns = CHANGES.columns;
const GAIN_FIELDS = {
  ...CHANGE,
  words: sql`${CHANGE.total} - ${dayHigh(
    CHANGE.total,
    CHANGE.endsChange,
    sql`over (
      partition by ${CHANGE.essay}, ${CHANGE.day} order by ${CHANGE.id}
      rows between unbounded preceding and 1 preceding
    )`,
  )}`,
} as const;

const GAINS: StatementPart<typeof GAIN_FIELDS> = statementPart("gains", GAIN_FIELDS);

const WORD_GAIN_PARTS: readonly WithSubquery[] = [
  CHANGES.as((select) =>
    select
      .from(essayWordChanges)
      .innerJoin(passages, eq(passages.id, essayWordChanges.essayId))
      .innerJoin(OPEN_GOALS.table, eq(passages.goalId, GOAL.id))
      .where(
        and(
          lte(essayWordChanges.at, ME.only.now),
          isAnyOf(
            essayWordChanges.essayId,
            new QueryBuilder()
              .select({ id: passages.id })
              .from(passages)
              .where(and(inOpenGoal(passages.goalId), eq(passages.type, "essay"))),
          ),
        ),
      ),
  ),
  GAINS.as((select) => select.from(CHANGES.table)),
];

const WORD_FIELDS = {
  essay: GAINS.columns.essay,
  at: GAINS.columns.at,
  words: sql`${GAINS.columns.words}::text`.mapWith(Number),
  active: GAINS.columns.active,
} as const;

function wordsColumn(user: UserRef): SQL<readonly EssayWords[]> {
  const { id, userId, kind, endsChange, words } = GAINS.columns;
  return readRows(WORD_FIELDS, (select) =>
    select
      .from(GAINS.table)
      .where(and(eq(userId, user), eq(kind, "save"), endsChange, gt(words, 0)))
      .orderBy(id),
  );
}

export { WORD_FIELDS, WORD_GAIN_PARTS, wordsColumn };
