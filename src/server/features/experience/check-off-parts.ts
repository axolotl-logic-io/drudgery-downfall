import { and, eq, type SQL, sql } from "drizzle-orm";
import { GOLD_DROP } from "@/data/features/potions/potions.ts";
import type { GoldDrop } from "@/domain/features/potions/potions.ts";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { Cadence } from "@/domain/features/streaks/streaks.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";

function openGrimoire(user: UserId, grimoireId: GrimoireId): SQL {
  return sql`
    select id, user_id from grimoires
    where ${and(eq(grimoires.id, grimoireId), grimoireOpenTo(user))}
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
      'grimoireId', grimoire_id,
      'event', event,
      'source', source,
      'gainedAt', ${savedInstant(sql`gained_at`)},
      'recordedAt', ${savedInstant(sql`recorded_at`)},
      'checkOffCadence', check_off_cadence,
      'earnedGrimoireId', earned_grimoire_id,
      'earnedSource', earned_source,
      'checkOffDay', check_off_day,
      'gold', gold,
      'skirmishId', skirmish_id,
      'recipients', array(
        select user_id from shared_healing where event_id = check_off.id order by user_id
      )
    ) as saved
    from check_off
  )
`;

function droppedGold({ oneIn, least, most }: GoldDrop): SQL {
  return sql`
    case when random() * ${oneIn}::int < 1
      then ${least}::int + floor(random() * ${most - least + 1}::int)::int
      else 0
    end
  `;
}

interface NewCheckOff {
  readonly source: string | SQL;
  readonly cadence: Cadence | undefined;
  readonly gainedAt?: SQL;
  readonly recordedAt?: SQL;
  readonly unless?: SQL | undefined;
  /** The skirmish whose monster this hits. */
  readonly skirmish?: SkirmishId | undefined;
}

function newCheckOff(
  user: UserId,
  {
    source,
    cadence,
    gainedAt = sql`now()`,
    recordedAt = sql`now()`,
    unless = sql`false`,
    skirmish,
  }: NewCheckOff,
): SQL {
  return sql`
    check_off as (
      insert into events (
        user_id, event, grimoire_id, source,
        check_off_cadence, gained_at, recorded_at, gold, skirmish_id
      )
      select
        ${user}::uuid, 'checking-off', id, ${source},
        ${cadence ?? null}, ${gainedAt}, ${recordedAt},
        ${droppedGold(GOLD_DROP)}, ${skirmish ?? null}::uuid
      from open_grimoire
      where not exists (select from events where ${unless})
      returning *
    ),
    ${SAVED_CHECK_OFF}
  `;
}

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
    ${SAVED_CHECK_OFF}
  `;
}

export { newCheckOff, openGrimoire, savedInstant, takenBackCheckOff };
