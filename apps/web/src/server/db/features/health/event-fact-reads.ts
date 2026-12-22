import { and, asc, eq, gte, sql } from "drizzle-orm";
import { EVENT_KIND } from "@/domain/experience/experience.ts";
import type { RecordedEvent } from "@/domain/health/health.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { AccountFacts } from "@/server/db/features/health/account-fact-reads.ts";
import type { Database } from "@/server/db/shared/client.ts";
import { eventOwnedBy } from "@/server/db/shared/owner-scope.ts";
import { events, sharedHealing } from "@/server/db/tables/events.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

interface EventFacts {
  readonly events: readonly RecordedEvent[];
  readonly receivedHealing: readonly Date[];
  // The quests the events' tasks are in now, open to the user or not.
  readonly questIds: readonly GrimoireId[];
}

// The user's events and healing they received from shared check-offs.
async function readEventFacts(
  db: Database,
  user: UserId,
  { since, timeZone, open }: AccountFacts,
): Promise<EventFacts> {
  const fields = {
    id: events.id,
    event: events.event,
    cadence: events.checkOffCadence,
    questId: events.questId,
    source: events.source,
    earnedQuestId: events.earnedQuestId,
    earnedSource: events.earnedSource,
    gainedAt: events.gainedAt,
    recordedAt: events.recordedAt,
  };
  const rows = await db
    .select({ ...fields, received: sql<boolean>`false` })
    .from(events)
    .where(and(eventOwnedBy(user), gte(events.recordedAt, since)))
    .unionAll(
      db
        .select({ ...fields, received: sql<boolean>`true` })
        .from(sharedHealing)
        .innerJoin(events, eq(events.id, sharedHealing.eventId))
        .where(
          and(eq(sharedHealing.userId, user), gte(events.recordedAt, since)),
        ),
    )
    .orderBy(asc(events.gainedAt), asc(events.id));
  const own: RecordedEvent[] = [];
  const receivedHealing: Date[] = [];
  const questIds: GrimoireId[] = [];
  for (const row of rows) {
    const event = EVENT_KIND.safeParse(row.event).data;
    if (event === undefined || event === "slaying") {
      continue;
    }
    const { id, cadence, gainedAt, recordedAt } = row;
    const questId = parseGrimoireId(row.questId ?? "");
    if (questId !== undefined) {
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
    const scopeId = parseGrimoireId(scope ?? "");
    let questTimeZone: string | undefined;
    if (scopeId !== undefined) {
      questTimeZone = open.get(scopeId);
    }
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

export { readEventFacts };
