import { type SQL, sql } from "drizzle-orm";
import type { RecordedEvent } from "@/domain/features/health/health.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import {
  type AccountFacts,
  recordedKind,
} from "@/server/features/health/account-fact-reads.ts";
import { eventOwnedBy } from "@/server/shared/db/owner-scope.ts";
import { type Row, readRowsSql } from "@/server/shared/db/read-rows.ts";
import { events, sharedHealing } from "@/server/shared/db/tables/events.ts";

interface EventFacts {
  readonly events: readonly RecordedEvent[];
  readonly receivedHealing: readonly Date[];
  // The quests the events' tasks are in now, open to the user or not.
  readonly questIds: readonly GrimoireId[];
}

// received is whether the event is another's, whose healing the user shared.
const EVENT_FIELDS = {
  id: events.id,
  event: sql`${events.event}`.mapWith(recordedKind),
  source: events.source,
  cadence: events.checkOffCadence,
  questId: events.questId,
  earnedQuestId: events.earnedQuestId,
  earnedSource: events.earnedSource,
  gainedAt: events.gainedAt,
  recordedAt: events.recordedAt,
  received: sql<boolean>`received`,
} as const;

type EventRow = Row<typeof EVENT_FIELDS>;

// The user's events and healing they received from shared check-offs.
function eventsColumn(user: UserId): SQL<readonly EventRow[]> {
  const isRecent = sql`${events.recordedAt} >= (select since from me)`;
  return readRowsSql(
    EVENT_FIELDS,
    (columns) => sql`select ${columns} from (
      select ${events}.*, false as received
      from ${events} where ${eventOwnedBy(user)} and ${isRecent}
      union all
      select ${events}.*, true as received
      from ${sharedHealing} join ${events} on ${events.id} = ${sharedHealing.eventId}
      where ${sharedHealing.userId} = ${user} and ${isRecent}
    ) ${events}
    order by ${events.gainedAt}, ${events.id}`,
  );
}

function eventFactsOf(
  rows: readonly EventRow[],
  { timeZone, open }: AccountFacts,
): EventFacts {
  const own: RecordedEvent[] = [];
  const receivedHealing: Date[] = [];
  const questIds: GrimoireId[] = [];
  for (const row of rows) {
    const { id, event, questId, cadence, gainedAt, recordedAt } = row;
    if (event === undefined) {
      continue;
    }
    if (questId !== null) {
      questIds.push(questId);
    }
    if (row.received) {
      receivedHealing.push(recordedAt);
      continue;
    }
    // A check-off moved with its task still counts where it was earned.
    let { questId: scope, source } = row;
    if (row.earnedSource !== null) {
      scope = row.earnedQuestId;
      source = row.earnedSource;
    }
    const questTimeZone: string | undefined =
      scope === null ? undefined : open.get(scope);
    own.push({
      id,
      event,
      source,
      taskKey: `${scope ?? "null"} ${source}`,
      cadence: cadence ?? undefined,
      gainedAt,
      recordedAt,
      timeZone: questTimeZone ?? timeZone,
      open: questTimeZone !== undefined,
    });
  }
  return { events: own, receivedHealing, questIds };
}

export { eventFactsOf, eventsColumn };
