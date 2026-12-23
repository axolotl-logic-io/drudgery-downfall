// The parts of Home's statement that its columns read from
// (src/server/features/home/home-reads.ts).
import { type SQL, sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import { secondsToMidnight } from "@/server/shared/db/grimoire-read-cache.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { grimoireOpenTo } from "@/server/shared/db/owner-scope.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// The Active quests open to the user, for a table's indexed column.
const ANY_ACTIVE_GRIMOIRE: SQL = sql`any(array(select id from open_quest where status = 'active'))`;

// me is always one row: the time, and the user's date. JavaScript dates hold
// milliseconds, so the time is cut to those. open_quest is every quest open
// to the user, with its owner's time zone and date.
function homeParts(user: UserId, timeZone: string, instant: SQL): SQL {
  const zone = sql`${timeZone}::text`;
  const now = sql`me.now`;
  return sql`
    me as materialized (
      select now, ${dateInTimeZone(sql`now`, zone)} as today,
             ${secondsToMidnight(sql`now`, zone)} as seconds_left
      from (select date_trunc('milliseconds', ${instant}) as now) clock
    ), open_quest as materialized (
      select ${quests.id}, ${quests.name}, ${quests.status}, ${quests.createdAt},
             ${quests.life}, ${quests.userId}, owner.time_zone,
             ${dateInTimeZone(now, sql`owner.time_zone`)} as today,
             ${secondsToMidnight(now, sql`owner.time_zone`)} as seconds_left
      from ${quests}
      join ${users} owner on owner.id = ${quests.userId}
      cross join me
      where ${grimoireOpenTo(user)}
    )`;
}

export { ANY_ACTIVE_GRIMOIRE, homeParts };
