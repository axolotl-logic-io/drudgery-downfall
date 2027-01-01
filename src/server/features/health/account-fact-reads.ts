import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import {
  EVENT_KIND,
  type Event,
  type EventCounts,
  type RecordedEventKind,
} from "@/domain/features/experience/experience.ts";
import type { GoalId } from "@/domain/shared/ids.ts";
import type { ME } from "@/server/features/health/account-parts.ts";
import { inActiveGoal, OPEN_GOALS } from "@/server/shared/db/open-goals.ts";
import { eventOwnedBy, type UserRef } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { passages } from "@/server/shared/db/tables/passages.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";

type OpenGoals = ReadonlyMap<GoalId, string>;

type Account = Row<typeof ME.columns>;

interface AccountFacts extends Account {
  readonly open: OpenGoals;
  readonly counts: EventCounts;
  readonly activeEssays: number;
}

const OPEN_FIELDS = {
  id: OPEN_GOALS.columns.id,
  timeZone: OPEN_GOALS.columns.timeZone,
} as const;

type OpenGoal = Row<typeof OPEN_FIELDS>;

const OPEN_COLUMN: SQL<readonly OpenGoal[]> = readRows(OPEN_FIELDS, (select) =>
  select.from(OPEN_GOALS.table).orderBy(OPEN_FIELDS.id),
);

const ACTIVE_ESSAYS_COLUMN: SQL<number> = sql`${new QueryBuilder()
  .select({ essays: sql`count(*)` })
  .from(passages)
  .where(and(inActiveGoal(passages.goalId), eq(passages.type, "essay")))}`.mapWith(Number);

const RECORDED_KIND = EVENT_KIND.exclude(["slaying"]);

function recordedKind(name: string): RecordedEventKind | undefined {
  return RECORDED_KIND.safeParse(name).data;
}

const COUNT_FIELDS = {
  event: sql<string>`${events.event}`.mapWith(recordedKind),
  count: sql<number>`count(*)::int`,
} as const;

type EventCount = Row<typeof COUNT_FIELDS>;

function countsColumn(user: UserRef): SQL<readonly EventCount[]> {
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
  open: readonly OpenGoal[],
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
export { ACTIVE_ESSAYS_COLUMN, accountFactsOf, countsColumn, OPEN_COLUMN, recordedKind };
