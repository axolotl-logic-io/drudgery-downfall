import { type SQL, sql } from "drizzle-orm";
import { z } from "zod";
import { CADENCES } from "@/constants/features/streaks/streaks.ts";
import { EVENT_KIND } from "@/domain/features/experience/experience.ts";
import type { RecordedEvent } from "@/domain/features/health/health.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { AccountFacts } from "@/server/features/health/account-fact-reads.ts";
import { JSON_INSTANT, jsonRows } from "@/server/shared/db/one-statement.ts";
import { eventOwnedBy } from "@/server/shared/db/owner-scope.ts";
import { events, sharedHealing } from "@/server/shared/db/tables/events.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

interface EventFacts {
  readonly events: readonly RecordedEvent[];
  readonly receivedHealing: readonly Date[];
  // The quests the events' tasks are in now, open to the user or not.
  readonly questIds: readonly GrimoireId[];
}

// The user's events and healing they received from shared check-offs.
function eventsColumn(user: UserId): SQL {
  const fields = sql`${events.id}, ${events.event}, ${events.source},
    ${events.checkOffCadence} as cadence, ${events.questId} as "questId",
    ${events.earnedQuestId} as "earnedQuestId",
    ${events.earnedSource} as "earnedSource",
    ${events.gainedAt} as "gainedAt", ${events.recordedAt} as "recordedAt"`;
  const isRecent = sql`${events.recordedAt} >= (select since from me)`;
  return jsonRows(sql`(
    select ${fields}, false as received
    from ${events} where ${eventOwnedBy(user)} and ${isRecent}
    union all
    select ${fields}, true as received
    from ${sharedHealing} join ${events} on ${events.id} = ${sharedHealing.eventId}
    where ${sharedHealing.userId} = ${user} and ${isRecent}
    order by "gainedAt", id
  )`);
}

const EVENT_ROWS = z.array(
  z.object({
    id: z.string(),
    event: z.string(),
    source: z.string(),
    cadence: z.enum(CADENCES).nullable(),
    questId: z.string().nullable(),
    earnedQuestId: z.string().nullable(),
    earnedSource: z.string().nullable(),
    gainedAt: JSON_INSTANT,
    recordedAt: JSON_INSTANT,
    received: z.boolean(),
  }),
);

function eventFactsOf(
  rows: z.infer<typeof EVENT_ROWS>,
  { timeZone, open }: AccountFacts,
): EventFacts {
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

export { EVENT_ROWS, eventFactsOf, eventsColumn };
