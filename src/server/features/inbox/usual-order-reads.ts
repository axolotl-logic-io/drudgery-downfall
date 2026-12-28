import { and, eq, gte, lt, type SQL, sql } from "drizzle-orm";
import type { UsualPlace } from "@/domain/features/inbox/inbox-task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { checkOffDay } from "@/server/shared/db/grimoire-today.ts";
import {
  CLOCK,
  inActiveGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { readRowsSql, selectNamed } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import {
  USUAL_ORDER_HALF_LIFE,
  USUAL_ORDER_LEAST_DAYS,
  USUAL_ORDER_MONTHS,
} from "@/shared/constants/inbox.ts";

const USUAL_PLACE_FIELDS = {
  id: sql`place.id`.mapWith(tasks.id),
  /** How often the task comes before another one, from 0 to 1. */
  earliness: sql`place.earliness`.mapWith(Number),
} as const;

// A past day filled in later has a made-up time, so only a check-off recorded
// at the time it was made counts. Today's don't, so the Inbox keeps its order
// while someone uses it.
function checkOffTimes(user: UserId): SQL {
  const day = checkOffDay(OPEN_GRIMOIRES.columns.timeZone);
  return selectNamed({
    id: tasks.id,
    day,
    at: sql`min(${events.gainedAt})`,
  })
    .from(events)
    .innerJoin(
      OPEN_GRIMOIRES.table,
      eq(events.grimoireId, OPEN_GRIMOIRES.columns.id),
    )
    .innerJoin(
      tasks,
      and(
        eq(tasks.grimoireId, events.grimoireId),
        eq(sql`${tasks.taskNumber}::text`, events.source),
      ),
    )
    .where(
      and(
        eq(events.userId, user),
        eq(events.event, "checking-off"),
        eq(events.gainedAt, events.recordedAt),
        gte(
          events.gainedAt,
          sql`${CLOCK.only.now} - make_interval(months => ${USUAL_ORDER_MONTHS})`,
        ),
        lt(day, OPEN_GRIMOIRES.columns.today),
        inActiveGrimoire(events.grimoireId),
        tasks.recurring,
      ),
    )
    .groupBy(tasks.id, day)
    .getSQL();
}

// Compares each two tasks only on the days when both were checked off, so a
// task that is skipped on some days keeps its place. Only the ratio of the
// days' weights matters, so any date can be the one they are measured from.
// Each day becomes one list before its tasks are paired, because a join of the
// check-offs by day compares every one with every other.
function usualPlacesColumn(user: UserId): SQL<readonly UsualPlace[]> {
  return readRowsSql(
    USUAL_PLACE_FIELDS,
    (columns) => sql`
      with done as materialized (${checkOffTimes(user)}),
      busy as (
        select id, count(*) over (partition by day) > 1 as is_shared from done
      ),
      known as (
        select id from busy where is_shared
        group by id having count(*) >= ${USUAL_ORDER_LEAST_DAYS}
      ),
      day as materialized (
        select
          array_agg(id order by at, id) as ids,
          power(
            0.5::float8,
            (${CLOCK.only.now}::date - day) / ${USUAL_ORDER_HALF_LIFE}::float8
          ) as weight
        from done
        where id in (select id from known)
        group by day
      ),
      pair as (
        select mine.id,
          sum(case when mine.place < other.place then weight else 0 end)
            / sum(weight) as share
        from day
        cross join lateral unnest(ids) with ordinality as mine(id, place)
        cross join lateral unnest(ids) with ordinality as other(id, place)
        where mine.id <> other.id
        group by mine.id, other.id
      ),
      place as (select id, avg(share) as earliness from pair group by id)
      select ${columns} from place order by earliness desc, id
    `,
  );
}

export { USUAL_PLACE_FIELDS, usualPlacesColumn };
