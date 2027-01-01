import { and, eq, gt, inArray, isNotNull, not, or, type SQL, sql } from "drizzle-orm";
import type {
  HomeGoal,
  HomePart,
  HomeTask,
  ItemId,
  ItemRecord,
} from "@/domain/features/home/home-items.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { changeDay, dayHigh, dayTotal } from "@/server/features/essays/word-gains.ts";
import { TASK_LABEL } from "@/server/features/passages/label-reads.ts";
import { PASSAGE_FIELDS } from "@/server/features/passages/passage-reads.ts";
import { checkOffDay, dateInTimeZone } from "@/server/shared/db/goal-today.ts";
import { activeTasks, CLOCK, inActiveGoal, OPEN_GOALS } from "@/server/shared/db/open-goals.ts";
import {
  checkOffInGoalOpenTo,
  passageOpenTo,
  tallyDayOpenTo,
  zoteroReferenceOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { readObject, readRows, readRowsSql, selectNamed } from "@/server/shared/db/read-rows.ts";
import { essayWordChanges } from "@/server/shared/db/tables/essays.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { zoteroReferences } from "@/server/shared/db/tables/zotero.ts";
import { DAYS_PER_MONTH, DONE_TASK_DAYS } from "@/shared/constants/consistency.ts";
import { HISTORY_DAYS } from "@/shared/constants/streaks.ts";

const GOAL: typeof OPEN_GOALS.columns = OPEN_GOALS.columns;
const TODAY: SQL = sql`${GOAL.today}`;
const TIME_ZONE: SQL = sql`${GOAL.timeZone}`;

const HOME_GOAL_FIELDS = {
  id: GOAL.id,
  name: GOAL.name,
  motivation: goals.motivation,
  today: sql<LocalDate>`${GOAL.today}::text`,
  timeZone: GOAL.timeZone,
} as const;

const HOME_GOALS_COLUMN: SQL<readonly HomeGoal[]> = readRows(HOME_GOAL_FIELDS, (select) =>
  select
    .from(OPEN_GOALS.table)
    .innerJoin(goals, eq(goals.id, GOAL.id))
    .where(eq(GOAL.status, "active"))
    .orderBy(GOAL.createdAt, GOAL.id),
);

const HOME_TASK_FIELDS = {
  goalId: GOAL.id,
  id: tasks.id,
  text: tasks.text,
  taskNumber: tasks.taskNumber,
  checkedOff: tasks.checkedOff,
  checkedOffOn: tasks.checkedOffOn,
  recurring: tasks.recurring,
  recurringSince: tasks.recurringSince,
  days: tasks.days,
  aimTimes: tasks.aimTimes,
  cadence: tasks.cadence,
  scheduledSince: tasks.scheduledSince,
  createdAt: tasks.createdAt,
  label: TASK_LABEL,
  passage: readObject(PASSAGE_FIELDS),
} as const;

const HOME_TASKS_COLUMN: SQL<readonly HomeTask[]> = readRows(HOME_TASK_FIELDS, (select) =>
  activeTasks(
    select,
    and(
      or(isNotNull(tasks.taskNumber), eq(passages.type, "tally")),
      or(
        tasks.recurring,
        not(tasks.checkedOff),
        gt(tasks.checkedOffOn, sql`${TODAY} - ${DONE_TASK_DAYS}::integer`),
      ),
    ),
  ),
);

const HOME_PART_FIELDS = {
  goalId: GOAL.id,
  ...PASSAGE_FIELDS,
  type: sql<"essay" | "zotero-collection">`${passages.type}`,
  days: passages.days,
} as const;

function homePartsColumn(user: UserId): SQL<readonly HomePart[]> {
  return readRows(HOME_PART_FIELDS, (select) =>
    select
      .from(passages)
      .innerJoin(OPEN_GOALS.table, eq(passages.goalId, GOAL.id))
      .where(
        and(
          inActiveGoal(passages.goalId),
          passageOpenTo(user),
          inArray(passages.type, ["essay", "zotero-collection"]),
        ),
      )
      .orderBy(GOAL.createdAt, GOAL.id, passages.position, passages.id),
  );
}

const ITEM_RECORD_FIELDS = {
  id: sql<ItemId>`work.item`,
  /** How many days ago each day was, newest first. */
  ages: sql<readonly number[]>`array_agg(work.age order by work.age)`,
  /** How many times a habit was done on each of those days, or 1. */
  times: sql<readonly number[]>`array_agg(work.times order by work.age)`,
  /** How much was counted, written or marked in the last month. */
  total: sql<string | null>`(sum(work.amount) filter (where work.age < ${DAYS_PER_MONTH}))::text`,
} as const;

const HISTORY_START: SQL = sql`${CLOCK.only.now} - make_interval(days => ${HISTORY_DAYS + 1})`;

function age(day: SQL): SQL {
  return sql`(${TODAY} - ${day})`;
}

function checkOffDays(user: UserId): SQL {
  const day = checkOffDay(TIME_ZONE);
  return selectNamed({
    item: tasks.id,
    age: age(day),
    times: sql`count(*)::integer`,
    amount: sql`null::numeric`,
  })
    .from(events)
    .innerJoin(OPEN_GOALS.table, eq(events.goalId, GOAL.id))
    .innerJoin(
      tasks,
      and(eq(tasks.goalId, events.goalId), eq(sql`${tasks.taskNumber}::text`, events.source)),
    )
    .where(
      and(
        inActiveGoal(events.goalId),
        checkOffInGoalOpenTo(user),
        sql`${events.gainedAt} >= ${HISTORY_START}`,
        tasks.recurring,
      ),
    )
    .groupBy(tasks.id, GOAL.today, day)
    .getSQL();
}

function countedDays(user: UserId): SQL {
  return selectNamed({
    item: tallyDays.taskId,
    age: age(sql`${tallyDays.localDate}`),
    times: sql`1`,
    amount: tallyDays.total,
  })
    .from(tallyDays)
    .innerJoin(OPEN_GOALS.table, eq(tallyDays.goalId, GOAL.id))
    .where(and(inActiveGoal(tallyDays.goalId), tallyDayOpenTo(user), gt(tallyDays.total, "0")))
    .getSQL();
}

// Words count when they take an essay past the most it had that day, as they do
// for experience.
function writtenDays(user: UserId): SQL {
  const changes = selectNamed({
    id: essayWordChanges.id,
    item: essayWordChanges.essayId,
    age: age(changeDay(TIME_ZONE)),
    counts: sql`${essayWordChanges.kind} = 'save' and ${essayWordChanges.endsChange}`,
    ends: essayWordChanges.endsChange,
    total: dayTotal(TIME_ZONE),
  })
    .from(essayWordChanges)
    .innerJoin(passages, eq(passages.id, essayWordChanges.essayId))
    .innerJoin(OPEN_GOALS.table, eq(passages.goalId, GOAL.id))
    .where(
      and(
        inActiveGoal(passages.goalId),
        passageOpenTo(user),
        sql`${essayWordChanges.at} >= ${HISTORY_START}`,
      ),
    )
    .getSQL();
  const before = dayHigh(
    sql`change.total`,
    sql`change.ends`,
    sql`over (
      partition by change.item, change.age order by change.id
      rows between unbounded preceding and 1 preceding
    )`,
  );
  return sql`
    select item, age, 1 as times, sum(words)::numeric as amount
    from (
      select change.*, change.total - ${before} as words from (${changes}) change
    ) gain
    where counts and words > 0
    group by item, age
  `;
}

function markedDays(user: UserId): SQL {
  const day = dateInTimeZone(sql`${zoteroReferences.checkedAt}`, TIME_ZONE);
  return selectNamed({
    item: zoteroReferences.passageId,
    age: age(day),
    times: sql`1`,
    amount: sql`count(*)::numeric`,
  })
    .from(zoteroReferences)
    .innerJoin(OPEN_GOALS.table, eq(zoteroReferences.goalId, GOAL.id))
    .where(
      and(
        inActiveGoal(zoteroReferences.goalId),
        zoteroReferenceOpenTo(user),
        zoteroReferences.checked,
        isNotNull(zoteroReferences.checkedAt),
      ),
    )
    .groupBy(zoteroReferences.passageId, GOAL.today, day)
    .getSQL();
}

/** Everyone's work on each item in someone's active goals, by day. */
function itemRecordsColumn(user: UserId): SQL<readonly ItemRecord[]> {
  return readRowsSql(
    ITEM_RECORD_FIELDS,
    (columns) => sql`
      select ${columns} from (
        ${checkOffDays(user)}
        union all ${countedDays(user)}
        union all ${writtenDays(user)}
        union all ${markedDays(user)}
      ) work
      where work.age between 0 and ${HISTORY_DAYS}
      group by work.item
      order by work.item
    `,
  );
}

export {
  HOME_GOAL_FIELDS,
  HOME_GOALS_COLUMN,
  HOME_PART_FIELDS,
  HOME_TASK_FIELDS,
  HOME_TASKS_COLUMN,
  homePartsColumn,
  ITEM_RECORD_FIELDS,
  itemRecordsColumn,
};
