import { and, eq, inArray, isNotNull, not, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { FinishedTask, GoalHistory } from "@/domain/features/goals/goal-history.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { Tally, TallyDay } from "@/domain/features/tallies/tally.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { changeDay, WORD_DELTA } from "@/server/features/essays/word-gains.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { type HabitRow, habitsColumn, wholeHabits } from "@/server/features/streaks/habit-reads.ts";
import { tallyColumn } from "@/server/features/tallies/tally-reads.ts";
import { checkOffDay, dateInTimeZone } from "@/server/shared/db/goal-today.ts";
import {
  checkOffInGoalOpenTo,
  passageOpenTo,
  taskOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { readObject, readRows } from "@/server/shared/db/read-rows.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { zoteroReferences } from "@/server/shared/db/tables/zotero.ts";

type WritingRow = Passage & { readonly days: readonly TallyDay[] };

interface GoalHistoryRow {
  readonly today: LocalDate;
  readonly habits: readonly HabitRow[];
  readonly tallies: readonly Tally[];
  readonly writing: readonly WritingRow[];
  readonly finished: readonly FinishedTask[];
}

const TIME_ZONE: SQL = sql`${users.timeZone}`;
const ALWAYS: SQL = sql`'-infinity'::date`;

/** How many words the essay that the query reads gained or lost each day. */
function writtenDays(): SQL<readonly TallyDay[]> {
  const day = changeDay(TIME_ZONE);
  const words = sql`sum(${WORD_DELTA})`;
  return readRows(
    { date: sql<LocalDate>`${day}::text`, total: sql<string>`${words}::text` },
    (select) =>
      select
        .from(essayWordChanges)
        .where(eq(essayWordChanges.essayId, passages.id))
        .groupBy(day)
        .having(sql`${words} <> 0`)
        .orderBy(day),
  );
}

/** How many references of the Zotero List that the query reads were marked each day. */
function markedDays(user: UserId): SQL<readonly TallyDay[]> {
  const day = dateInTimeZone(sql`${zoteroReferences.checkedAt}`, TIME_ZONE);
  return readRows(
    { date: sql<LocalDate>`${day}::text`, total: sql<string>`count(*)::text` },
    (select) =>
      select
        .from(zoteroReferences)
        .where(
          and(
            eq(zoteroReferences.passageId, passages.id),
            zoteroReferenceOpenTo(user),
            zoteroReferences.checked,
            isNotNull(zoteroReferences.checkedAt),
          ),
        )
        .groupBy(day)
        .orderBy(day),
  );
}

function writingColumn(user: UserId): SQL<readonly WritingRow[]> {
  const written = writtenDays();
  const days = sql`case when ${eq(passages.type, "essay")} then ${written} else ${markedDays(user)} end`;
  return readRows({ ...PASSAGE_FIELDS, days: days.mapWith(written.decoder) }, (select) =>
    select
      .from(passages)
      .where(
        and(
          eq(passages.goalId, goals.id),
          inArray(passages.type, ["essay", "zotero-collection"]),
          passageOpenTo(user),
        ),
      )
      .orderBy(passages.position),
  );
}

/** Tasks that were finished before the site kept the day have the day of their check-off. */
function finishedColumn(user: UserId): SQL<readonly FinishedTask[]> {
  const checkedOffOn = new QueryBuilder()
    .select({ day: sql`max(${checkOffDay(TIME_ZONE)})` })
    .from(events)
    .where(
      and(
        eq(events.goalId, tasks.goalId),
        eq(events.source, sql`${tasks.taskNumber}::text`),
        checkOffInGoalOpenTo(user),
      ),
    );
  const addedOn = dateInTimeZone(sql`${tasks.createdAt}`, TIME_ZONE);
  return readRows(
    {
      id: tasks.id,
      passageId: tasks.passageId,
      text: tasks.text,
      finishedOn: sql<LocalDate>`coalesce(${tasks.checkedOffOn}, (${checkedOffOn}), ${addedOn})::text`,
    },
    (select) =>
      select
        .from(tasks)
        .where(
          and(eq(tasks.goalId, goals.id), not(tasks.recurring), tasks.checkedOff, taskOpenTo(user)),
        )
        .orderBy(tasks.position, tasks.id),
  );
}

/** Everything that was done for the goal that the query reads. */
function historyColumn(user: UserId, today: SQL<string>): SQL<GoalHistoryRow> {
  return readObject({
    today: sql<LocalDate>`${today}::text`,
    habits: habitsColumn(user),
    tallies: tallyColumn(user, today, { first: ALWAYS }),
    writing: writingColumn(user),
    finished: finishedColumn(user),
  });
}

function toGoalHistory(
  goalId: GoalId,
  { today, habits, tallies, writing, finished }: GoalHistoryRow,
): GoalHistory {
  return {
    goalId,
    today,
    habits: wholeHabits(habits),
    tallies,
    writing: writing.map(({ days, ...passage }) => ({ passage, days })),
    finished,
  };
}

export { historyColumn, toGoalHistory };
