import { and, eq, type SQL, sql } from "drizzle-orm";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { checkOffDay } from "@/server/shared/db/goal-today.ts";
import { goalOpenTo } from "@/server/shared/db/owner-scope.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";

function openGoal(user: UserId, goalId: GoalId): SQL {
  return sql`
    select id, user_id from goals
    where ${and(eq(goals.id, goalId), goalOpenTo(user))}
  `;
}

function savedInstant(column: SQL): SQL {
  return sql`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
}

const SAVED_CHECK_OFF: SQL = sql`
  saved_check_off as (
    select jsonb_build_object(
      'id', id,
      'userId', user_id,
      'goalId', goal_id,
      'event', event,
      'source', source,
      'gainedAt', ${savedInstant(sql`gained_at`)},
      'recordedAt', ${savedInstant(sql`recorded_at`)},
      'checkOffCadence', check_off_cadence,
      'earnedGoalId', earned_goal_id,
      'earnedSource', earned_source,
      'checkOffDay', check_off_day,
      'recipients', array(select user_id from healing order by user_id)
    ) as saved
    from check_off
  )
`;

interface NewCheckOff {
  readonly source: string | SQL;
  readonly cadence: Cadence | undefined;
  readonly gainedAt?: SQL;
  readonly recordedAt?: SQL;
  /** Only for a check-off made later than the day it is for. */
  readonly day?: LocalDate | undefined;
}

function newCheckOff(
  user: UserId,
  { source, cadence, gainedAt = sql`now()`, recordedAt = sql`now()`, day }: NewCheckOff,
): SQL {
  return sql`
    check_off as (
      insert into events (
        user_id, event, goal_id, source,
        check_off_cadence, gained_at, recorded_at, check_off_day
      )
      select
        ${user}::uuid, 'checking-off', id, ${source},
        ${cadence ?? null}, ${gainedAt}, ${recordedAt},
        ${day ?? null}::date
      from open_goal
      returning *
    ),
    healing as (
      insert into shared_healing (user_id, event_id)
      select person.user_id, check_off.id
      from check_off cross join (
        select user_id from open_goal
        union all
        select user_id from goal_members
        where goal_id = (select id from open_goal)
      ) as person
      where check_off.check_off_cadence is not null
        and person.user_id <> check_off.user_id
      returning user_id
    ),
    ${SAVED_CHECK_OFF}
  `;
}

function takenBackCheckOff(
  source: string,
  on?: { readonly day: LocalDate; readonly timeZone: string },
): SQL {
  const isOnDay =
    on === undefined ? sql`true` : sql`${checkOffDay(sql`${on.timeZone}`)} = ${on.day}`;
  return sql`
    check_off as (
      delete from events
      where id = (
        select id from events
        where goal_id = (select id from open_goal)
          and event = 'checking-off'
          and source = ${source}
          and ${isOnDay}
        order by gained_at desc, id desc
        limit 1
      )
      returning *
    ),
    healing as (
      select user_id from shared_healing
      where event_id = (select id from check_off)
    ),
    ${SAVED_CHECK_OFF}
  `;
}

export { newCheckOff, openGoal, savedInstant, takenBackCheckOff };
