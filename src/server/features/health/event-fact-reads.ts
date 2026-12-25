import { and, eq, getTableColumns, gte, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { RecordedEvent } from "@/domain/features/health/health.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { writingEssay } from "@/server/features/essays/word-gains.ts";
import {
  type AccountFacts,
  recordedKind,
} from "@/server/features/health/account-fact-reads.ts";
import { ME } from "@/server/features/health/account-parts.ts";
import { eventOwnedBy } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRows } from "@/server/shared/db/read-rows.ts";
import { events, sharedHealing } from "@/server/shared/db/tables/events.ts";

interface EventFacts {
  readonly events: readonly RecordedEvent[];
  readonly receivedHealing: readonly Date[];
  // The grimoires the events' tasks are in now, open to the user or not.
  readonly grimoireIds: readonly GrimoireId[];
}

// received is whether the event is another's, whose healing the user shared.
const EVENT_FIELDS = {
  id: events.id,
  event: sql`${events.event}`.mapWith(recordedKind),
  source: events.source,
  cadence: events.checkOffCadence,
  grimoireId: events.grimoireId,
  earnedGrimoireId: events.earnedGrimoireId,
  earnedSource: events.earnedSource,
  gainedAt: events.gainedAt,
  recordedAt: events.recordedAt,
  received: sql<boolean>`received`,
} as const;

type EventRow = Row<typeof EVENT_FIELDS>;

// The user's events and healing they received from shared check-offs, since
// their health began. The two are read apart, so each uses its own index, and
// together take the name of the events table, which EVENT_FIELDS reads.
function eventsColumn(user: UserId): SQL<readonly EventRow[]> {
  const isRecent = gte(events.recordedAt, ME.only.since);
  const own = new QueryBuilder()
    .select({
      ...getTableColumns(events),
      received: sql<boolean>`false`.as("received"),
    })
    .from(events)
    .where(and(eventOwnedBy(user), isRecent));
  const shared = new QueryBuilder()
    .select({
      ...getTableColumns(events),
      received: sql<boolean>`true`.as("received"),
    })
    .from(sharedHealing)
    .innerJoin(events, eq(events.id, sharedHealing.eventId))
    .where(and(eq(sharedHealing.userId, user), isRecent));
  return readRows(EVENT_FIELDS, (select) =>
    select
      .from(own.unionAll(shared).as("events"))
      .orderBy(events.gainedAt, events.id),
  );
}

function eventFactsOf(
  rows: readonly EventRow[],
  { timeZone, open }: AccountFacts,
): EventFacts {
  const own: RecordedEvent[] = [];
  const receivedHealing: Date[] = [];
  const grimoireIds: GrimoireId[] = [];
  for (const row of rows) {
    const { id, event, grimoireId, cadence, gainedAt, recordedAt } = row;
    if (event === undefined) {
      continue;
    }
    if (grimoireId !== null) {
      grimoireIds.push(grimoireId);
    }
    if (row.received) {
      receivedHealing.push(recordedAt);
      continue;
    }
    // A check-off moved with its task still counts where it was earned.
    let { grimoireId: scope, source } = row;
    if (row.earnedSource !== null) {
      scope = row.earnedGrimoireId;
      source = row.earnedSource;
    }
    const grimoireTimeZone: string | undefined =
      scope === null ? undefined : open.get(scope);
    own.push({
      id,
      event,
      essay: event === "writing" ? writingEssay(source) : undefined,
      taskKey: `${scope ?? "null"} ${source}`,
      cadence: cadence ?? undefined,
      gainedAt,
      recordedAt,
      timeZone: grimoireTimeZone ?? timeZone,
      open: grimoireTimeZone !== undefined,
    });
  }
  return { events: own, receivedHealing, grimoireIds };
}

export { eventFactsOf, eventsColumn };
