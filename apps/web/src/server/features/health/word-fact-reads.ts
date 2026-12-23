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
import { ME } from "@/server/features/health/account-parts.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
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

// Each paragraph's change, with its grimoire's day. The paragraphs that one
// save changed share a change number.
const CHANGE_FIELDS = {
  id: essayWordChanges.id,
  essay: essayWordChanges.essayId,
  userId: essayWordChanges.userId,
  at: essayWordChanges.at,
  kind: essayWordChanges.kind,
  endsChange: essayWordChanges.endsChange,
  delta: sql`${essayWordChanges.wordsAfter} - ${essayWordChanges.wordsBefore}`,
  active: sql<boolean>`${GRIMOIRE.status} = 'active'`,
  day: dateInTimeZone(sql`${essayWordChanges.at}`, GRIMOIRE.timeZone),
  change: sql`count(*) filter (where ${essayWordChanges.endsChange}) over (
    partition by ${essayWordChanges.essayId} order by ${essayWordChanges.id}
    rows between unbounded preceding and 1 preceding
  )`,
} as const;

const CHANGES: StatementPart<typeof CHANGE_FIELDS> = statementPart(
  "changes",
  CHANGE_FIELDS,
);

// Each whole save, and its essay's running total for the day.
const CHANGE: typeof CHANGES.columns = CHANGES.columns;
const SAVE_FIELDS = {
  ...CHANGE,
  id: sql`max(${CHANGE.id})`,
  endsChange: sql<boolean>`bool_or(${CHANGE.endsChange})`,
  delta: sql`sum(${CHANGE.delta})`,
  total: sql`sum(sum(${CHANGE.delta})) over (
    partition by ${CHANGE.essay}, ${CHANGE.day} order by max(${CHANGE.id})
  )`,
} as const;

const SAVES: StatementPart<typeof SAVE_FIELDS> = statementPart(
  "saves",
  SAVE_FIELDS,
);

// The words each save added above its essay's highest total that day. Other
// writers' changes affect the high for the essay.
const SAVE: typeof SAVES.columns = SAVES.columns;
const GAIN_FIELDS = {
  ...SAVE,
  words: sql`${SAVE.total} - greatest(0, max(${SAVE.total}) over (
    partition by ${SAVE.essay}, ${SAVE.day} order by ${SAVE.id}
    rows between unbounded preceding and 1 preceding
  ))`,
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
  SAVES.as((select) =>
    select
      .from(CHANGES.table)
      .groupBy(
        CHANGE.essay,
        CHANGE.change,
        CHANGE.userId,
        CHANGE.at,
        CHANGE.active,
        CHANGE.day,
        CHANGE.kind,
      )
      .having(SAVE_FIELDS.endsChange),
  ),
  GAINS.as((select) => select.from(SAVES.table)),
];

// One save of an essay and the words it gained. active is whether the essay's
// grimoire is.
const WORD_FIELDS = {
  essay: GAINS.columns.essay,
  at: GAINS.columns.at,
  words: sql`${GAINS.columns.words}::text`.mapWith(Number),
  active: GAINS.columns.active,
} as const;

// The user's saves that gained words, in essays of grimoires open to them.
function wordsColumn(user: UserId): SQL<readonly EssayWords[]> {
  const { id, userId, kind, delta, words } = GAINS.columns;
  return readRows(WORD_FIELDS, (select) =>
    select
      .from(GAINS.table)
      .where(
        and(eq(userId, user), eq(kind, "save"), gt(delta, 0), gt(words, 0)),
      )
      .orderBy(id),
  );
}

export { WORD_FIELDS, WORD_GAIN_PARTS, wordsColumn };
