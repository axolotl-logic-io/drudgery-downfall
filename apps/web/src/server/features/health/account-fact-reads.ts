import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import { NO_EVENTS } from "@/constants/features/experience/experience.ts";
import {
  EVENT_KIND,
  type Event,
  type EventCounts,
  type RecordedEventKind,
} from "@/domain/features/experience/experience.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { ME } from "@/server/features/health/account-parts.ts";
import {
  inActiveGrimoire,
  OPEN_GRIMOIRES,
} from "@/server/shared/db/open-grimoires.ts";
import { eventOwnedBy } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";

// Every grimoire open to a user, by id, with its owner's time zone.
type OpenGrimoires = ReadonlyMap<GrimoireId, string>;

type Account = Row<typeof ME.columns>;

interface AccountFacts extends Account {
  readonly open: OpenGrimoires;
  readonly counts: EventCounts;
  readonly activeEssays: number;
}

const OPEN_FIELDS = {
  id: OPEN_GRIMOIRES.columns.id,
  timeZone: OPEN_GRIMOIRES.columns.timeZone,
} as const;

type OpenGrimoire = Row<typeof OPEN_FIELDS>;

const OPEN_COLUMN: SQL<readonly OpenGrimoire[]> = readRows(
  OPEN_FIELDS,
  (select) => select.from(OPEN_GRIMOIRES.table).orderBy(OPEN_FIELDS.id),
);

// How many essays the user's Active grimoires hold.
const ACTIVE_ESSAYS_COLUMN: SQL<number> = sql`${new QueryBuilder()
  .select({ essays: sql`count(*)` })
  .from(passages)
  .where(
    and(inActiveGrimoire(passages.grimoireId), eq(passages.type, "essay")),
  )}`.mapWith(Number);

// An event's kind, or undefined for one that this version doesn't record.
// Slaying comes from replay.
const RECORDED_KIND = EVENT_KIND.exclude(["slaying"]);

function recordedKind(name: string): RecordedEventKind | undefined {
  return RECORDED_KIND.safeParse(name).data;
}

const COUNT_FIELDS = {
  event: sql`${events.event}`.mapWith(recordedKind),
  count: sql<number>`count(*)::int`,
} as const;

type EventCount = Row<typeof COUNT_FIELDS>;

// Lifetime experience includes events from before health began.
function countsColumn(user: UserId): SQL<readonly EventCount[]> {
  return readRows(COUNT_FIELDS, (select) =>
    select.from(events).where(eventOwnedBy(user)).groupBy(events.event),
  );
}

function eventCounts(counted: readonly EventCount[]): EventCounts {
  const counts: Record<Event, number> = { ...NO_EVENTS };
  for (const { event, count } of counted) {
    if (event !== undefined) {
      counts[event] = count;
    }
  }
  return counts;
}

function accountFactsOf(
  account: Account,
  counted: readonly EventCount[],
  open: readonly OpenGrimoire[],
  activeEssays: number,
): AccountFacts {
  return {
    ...account,
    open: new Map(open.map(({ id, timeZone }) => [id, timeZone])),
    counts: eventCounts(counted),
    activeEssays,
  };
}

export type { AccountFacts };
export {
  ACTIVE_ESSAYS_COLUMN,
  accountFactsOf,
  countsColumn,
  OPEN_COLUMN,
  recordedKind,
};
