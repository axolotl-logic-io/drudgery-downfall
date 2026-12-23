import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import {
  EVENT_KIND,
  type Event,
  type EventCounts,
} from "@/domain/features/experience/experience.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import {
  eventOwnedBy,
  grimoireOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

// Every quest open to a user, by id, with its owner's time zone.
type OpenGrimoires = ReadonlyMap<GrimoireId, string>;

interface AccountFacts {
  readonly now: Date;
  readonly since: Date;
  readonly timeZone: string;
  // Whether the account exists.
  readonly found: boolean;
  readonly open: OpenGrimoires;
  readonly counts: EventCounts;
  readonly activeEssays: number;
}

interface ReplayMoment {
  // The instant to replay to, the database's clock unless given.
  readonly clock?: SQL;
  // Whether to hold the account until the transaction ends.
  readonly isLocked?: boolean;
}

// The quests the statement reads through, for a table's indexed column.
const ANY_OPEN_GRIMOIRE: SQL = sql`any(array(select id from open_quest))`;

// The parts the rest of the replay reads from. me is always one row: the
// time; when the user's health began, or the same time for an account that
// is gone; and their time zone. open_quest is every quest open to them,
// with its owner's time zone and date. JavaScript dates hold milliseconds,
// so the times are cut to those before SQL compares anything with them.
function accountParts(
  user: UserId,
  { clock = databaseInstant(), isLocked = false }: ReplayMoment,
): SQL {
  let lock = sql``;
  if (isLocked) {
    lock = sql`for update`;
  }
  const today = dateInTimeZone(sql`me.now`, sql`owner.time_zone`);
  return sql`
    clock as materialized (
      select date_trunc('milliseconds', ${clock}) as now
    ), account as materialized (
      select id, time_zone, date_trunc('milliseconds', health_since) as since
      from ${users} where ${users.id} = ${user} ${lock}
    ), me as materialized (
      select clock.now, coalesce(account.since, clock.now) as since,
             coalesce(account.time_zone, 'UTC') as time_zone,
             account.id is not null as found
      from clock left join account on true
    ), open_quest as materialized (
      select ${quests.id}, ${quests.name}, ${quests.status}, ${quests.createdAt},
             owner.time_zone, ${today} as today
      from ${quests}
      join ${users} owner on owner.id = ${quests.userId}
      cross join me
      where ${grimoireOpenTo(user)}
    )`;
}

// Each quest open to the user, with how many essays it holds.
const OPEN_COLUMN: SQL = jsonRows(sql`(
  select q.id, q.status, q.time_zone as "timeZone", (
    select count(*)::int from ${passages}
    where ${passages.questId} = q.id and ${passages.type} = 'essay'
  ) as essays
  from open_quest q order by q.id
)`);

// Lifetime experience includes events from before health began.
function accountColumns(user: UserId): SQL {
  return sql`
    (select json_build_object(
      'now', now, 'since', since, 'timeZone', time_zone, 'found', found
    ) from me) as account,
    (select json_object_agg(event, count) from (
      select ${events.event}, count(*)::int as count
      from ${events} where ${eventOwnedBy(user)} group by ${events.event}
    ) counted) as counts,
    ${OPEN_COLUMN} as open`;
}

const ACCOUNT_ROW = z.object({
  account: z.object({
    now: JSON_INSTANT,
    since: JSON_INSTANT,
    timeZone: z.string(),
    found: z.boolean(),
  }),
  counts: z.record(z.string(), z.number()).nullable(),
  open: z.array(
    z.object({
      id: z.string(),
      status: z.string(),
      timeZone: z.string(),
      essays: z.number(),
    }),
  ),
});

// Slaying comes from replay.
function eventCounts(
  counted: Readonly<Record<string, number>> | null,
): EventCounts {
  const counts: Record<Event, number> = { ...NO_EVENTS };
  const kinds = Object.entries(counted ?? {});
  for (const [name, count] of kinds) {
    const event = EVENT_KIND.safeParse(name).data;
    if (event !== undefined && event !== "slaying") {
      counts[event] = count;
    }
  }
  return counts;
}

function accountFactsOf({
  account,
  counts,
  open,
}: z.infer<typeof ACCOUNT_ROW>): AccountFacts {
  return {
    ...account,
    open: new Map(
      open.flatMap(({ id, timeZone }) => {
        const questId = parseGrimoireId(id);
        if (questId === undefined) {
          return [];
        }
        return [[questId, timeZone]];
      }),
    ),
    counts: eventCounts(counts),
    activeEssays: open
      .filter(({ status }) => status === "active")
      .reduce((total, { essays }) => total + essays, 0),
  };
}

export type { AccountFacts, ReplayMoment };
export {
  ACCOUNT_ROW,
  ANY_OPEN_GRIMOIRE,
  accountColumns,
  accountFactsOf,
  accountParts,
};
