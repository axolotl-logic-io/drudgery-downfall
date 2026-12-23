import { type SQL, sql } from "drizzle-orm";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import {
  EVENT_KIND,
  type Event,
  type EventCounts,
  type RecordedEventKind,
} from "@/domain/features/experience/experience.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { dateInTimeZone } from "@/server/shared/db/grimoire-today.ts";
import {
  eventOwnedBy,
  grimoireOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { type Row, readRowsSql } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { users } from "@/server/shared/db/tables/users.ts";

// Every quest open to a user, by id, with its owner's time zone.
type OpenGrimoires = ReadonlyMap<GrimoireId, string>;

// The one row of me. found is whether the account exists.
const ACCOUNT_FIELDS = {
  now: sql`me.now`.mapWith(users.healthSince),
  since: sql`me.since`.mapWith(users.healthSince),
  timeZone: sql`me.time_zone`.mapWith(users.timeZone),
  found: sql<boolean>`me.found`,
} as const;

type Account = Row<typeof ACCOUNT_FIELDS>;

interface AccountFacts extends Account {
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
  const lock = isLocked ? sql`for update` : sql``;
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
const OPEN_FIELDS = {
  id: sql`q.id`.mapWith(quests.id),
  status: sql`q.status`.mapWith(quests.status),
  timeZone: sql`q.time_zone`.mapWith(users.timeZone),
  essays: sql<number>`(
    select count(*)::int from ${passages}
    where ${passages.questId} = q.id and ${passages.type} = 'essay'
  )`,
} as const;

type OpenGrimoire = Row<typeof OPEN_FIELDS>;

const OPEN_COLUMN: SQL<readonly OpenGrimoire[]> = readRowsSql(
  OPEN_FIELDS,
  (columns) => sql`select ${columns} from open_quest q order by q.id`,
);

// An event's kind, or undefined for one that this version doesn't record.
// Slaying comes from replay.
const RECORDED_KIND = EVENT_KIND.exclude(["slaying"]);

function recordedKind(name: string): RecordedEventKind | undefined {
  return RECORDED_KIND.safeParse(name).data;
}

function eventCounts(counted: Readonly<Record<string, number>>): EventCounts {
  const counts: Record<Event, number> = { ...NO_EVENTS };
  for (const [name, count] of Object.entries(counted)) {
    const event = recordedKind(name);
    if (event !== undefined) {
      counts[event] = count;
    }
  }
  return counts;
}

// Lifetime experience includes events from before health began.
function countsColumn(user: UserId): SQL<EventCounts> {
  return sql`(select coalesce(json_object_agg(event, count), '{}') from (
    select ${events.event}, count(*)::int as count
    from ${events} where ${eventOwnedBy(user)} group by ${events.event}
  ) counted)`.mapWith(eventCounts);
}

function accountFactsOf(
  account: Account,
  counts: EventCounts,
  open: readonly OpenGrimoire[],
): AccountFacts {
  return {
    ...account,
    open: new Map(open.map(({ id, timeZone }) => [id, timeZone])),
    counts,
    activeEssays: open
      .filter(({ status }) => status === "active")
      .reduce((total, { essays }) => total + essays, 0),
  };
}

export type { AccountFacts, ReplayMoment };
export {
  ACCOUNT_FIELDS,
  ANY_OPEN_GRIMOIRE,
  accountFactsOf,
  accountParts,
  countsColumn,
  OPEN_COLUMN,
  recordedKind,
};
