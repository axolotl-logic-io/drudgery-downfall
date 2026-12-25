// Parts of one SQL statement that gives or takes back a check-off. The
// statement starts with open_grimoire, from openGrimoire. Every other part
// takes the grimoire from it, so none changes anything when it is empty: when
// the grimoire is not open to the acting user.
import { and, eq, type SQL, sql } from "drizzle-orm";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";

// The grimoire, if it is open to user, for `with open_grimoire as (…)`.
function openGrimoire(user: UserId, grimoireId: GrimoireId): SQL {
  return sql`
    select id, user_id from grimoires
    where ${and(eq(grimoires.id, grimoireId), grimoireOpenTo(user))}
  `;
}

// A timestamptz as an inverse's JSON holds it.
function savedInstant(column: SQL): SQL {
  return sql`to_char(${column} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`;
}

// The row of check_off, with the people in healing, as an inverse saves it
// (CHECK_OFF in src/server/features/passages/passage-inverse.ts).
const SAVED_CHECK_OFF: SQL = sql`
  saved_check_off as (
    select jsonb_build_object(
      'id', id,
      'userId', user_id,
      'grimoireId', grimoire_id,
      'event', event,
      'source', source,
      'gainedAt', ${savedInstant(sql`gained_at`)},
      'recordedAt', ${savedInstant(sql`recorded_at`)},
      'checkOffCadence', check_off_cadence,
      'earnedGrimoireId', earned_grimoire_id,
      'earnedSource', earned_source,
      'checkOffDay', check_off_day,
      'recipients', array(select user_id from healing order by user_id)
    ) as saved
    from check_off
  )
`;

interface NewCheckOff {
  // The task's number, as text.
  readonly source: string | SQL;
  // How often the task repeats, when it does.
  readonly cadence: Cadence | undefined;
  readonly gainedAt?: SQL;
  readonly recordedAt?: SQL;
  // The check-offs that leave nothing to give.
  readonly unless?: SQL | undefined;
}

// Gives user a check-off. They keep its experience and hit. For a recurring
// task, the other people in the grimoire share its healing.
function newCheckOff(
  user: UserId,
  {
    source,
    cadence,
    gainedAt = sql`now()`,
    recordedAt = sql`now()`,
    unless = sql`false`,
  }: NewCheckOff,
): SQL {
  return sql`
    check_off as (
      insert into events (
        user_id, event, grimoire_id, source,
        check_off_cadence, gained_at, recorded_at
      )
      select
        ${user}::uuid, 'checking-off', id, ${source},
        ${cadence ?? null}, ${gainedAt}, ${recordedAt}
      from open_grimoire
      where not exists (select from events where ${unless})
      returning *
    ),
    healing as (
      insert into shared_healing (user_id, event_id)
      select person.user_id, check_off.id
      from check_off cross join (
        select user_id from open_grimoire
        union all
        select user_id from grimoire_members
        where grimoire_id = (select id from open_grimoire)
      ) as person
      where check_off.check_off_cadence is not null
        and person.user_id <> check_off.user_id
      returning user_id
    ),
    ${SAVED_CHECK_OFF}
  `;
}

// Takes back the task's newest check-off, whoever gained it, with the
// healing that others share.
function takenBackCheckOff(source: string): SQL {
  return sql`
    check_off as (
      delete from events
      where id = (
        select id from events
        where grimoire_id = (select id from open_grimoire)
          and event = 'checking-off'
          and source = ${source}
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

export { newCheckOff, openGrimoire, savedInstant, takenBackCheckOff };
