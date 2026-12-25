import {
  and,
  eq,
  gt,
  lte,
  type SQL,
  sql,
  type WithSubquery,
} from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { EssayWords } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  changeDay,
  dayHigh,
  dayTotal,
} from "@/server/features/essays/word-gains.ts";
import { ME } from "@/server/features/health/account-parts.ts";
import {
  inOpenGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { readRows } from "@/server/shared/db/read-rows.ts";
import {
  isAnyOf,
  type StatementPart,
  statementPart,
} from "@/server/shared/db/statement-part.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

const GRIMOIRE: typeof OPEN_GRIMOIRES.columns = OPEN_GRIMOIRES.columns;

// Each paragraph's change, and its essay's total for the day so far.
const CHANGE_FIELDS = {
  id: essayWordChanges.id,
  essay: essayWordChanges.essayId,
  userId: essayWordChanges.userId,
  at: essayWordChanges.at,
  kind: essayWordChanges.kind,
  endsChange: essayWordChanges.endsChange,
  active: sql<boolean>`${GRIMOIRE.status} = 'active'`,
  day: changeDay(GRIMOIRE.timeZone),
  total: dayTotal(GRIMOIRE.timeZone),
} as const;

const CHANGES: StatementPart<typeof CHANGE_FIELDS> = statementPart(
  "changes",
  CHANGE_FIELDS,
);

// The words that the essay's total passes the day's high by at each change.
// Other writers' changes affect the high for the essay.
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

const GAINS: StatementPart<typeof GAIN_FIELDS> = statementPart(
  "gains",
  GAIN_FIELDS,
);

const WORD_GAIN_PARTS: readonly WithSubquery[] = [
  CHANGES.as((select) =>
    select
      .from(essayWordChanges)
      .innerJoin(passages, eq(passages.id, essayWordChanges.essayId))
      .innerJoin(OPEN_GRIMOIRES.table, eq(passages.grimoireId, GRIMOIRE.id))
      .where(
        and(
          lte(essayWordChanges.at, ME.only.now),
          isAnyOf(
            essayWordChanges.essayId,
            new QueryBuilder()
              .select({ id: passages.id })
              .from(passages)
              .where(
                and(
                  inOpenGrimoire(passages.grimoireId),
                  eq(passages.type, "essay"),
                ),
              ),
          ),
        ),
      ),
  ),
  GAINS.as((select) => select.from(CHANGES.table)),
];

// One save of an essay and the words it gained. active is whether the essay's
// grimoire is.
const WORD_FIELDS = {
  essay: GAINS.columns.essay,
  at: GAINS.columns.at,
  words: sql`${GAINS.columns.words}::text`.mapWith(Number),
  active: GAINS.columns.active,
} as const;

// The user's saves that gained words, in essays of grimoires open to them. A
// save of many paragraphs gains what its last change ends with.
function wordsColumn(user: UserId): SQL<readonly EssayWords[]> {
  const { id, userId, kind, endsChange, words } = GAINS.columns;
  return readRows(WORD_FIELDS, (select) =>
    select
      .from(GAINS.table)
      .where(and(eq(userId, user), eq(kind, "save"), endsChange, gt(words, 0)))
      .orderBy(id),
  );
}

export { WORD_FIELDS, WORD_GAIN_PARTS, wordsColumn };
