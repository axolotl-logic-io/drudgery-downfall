import { and, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import {
  EVENT_KIND,
  type Event,
  type EventCounts,
} from "@/domain/experience/experience.ts";
import type { GrimoireId, UserId } from "@/domain/ids.ts";
import type { Database } from "@/server/db/shared/client.ts";
import {
  databaseInstant,
  databaseNow,
} from "@/server/db/shared/database-clock.ts";
import {
  eventOwnedBy,
  grimoireOpenTo,
} from "@/server/db/shared/owner-scope.ts";
import { events } from "@/server/db/tables/events.ts";
import { quests } from "@/server/db/tables/grimoires.ts";
import { passages } from "@/server/db/tables/passages.ts";
import { users } from "@/server/db/tables/users.ts";
import { NO_EVENTS } from "@/shared/constants/experience.ts";
import { parseGrimoireId } from "@/shared/text/ids.ts";

// Every quest open to a user, by id, with its owner's time zone.
type OpenGrimoires = ReadonlyMap<GrimoireId, string>;

interface AccountFacts {
  readonly now: Date;
  readonly since: Date;
  readonly timeZone: string;
  readonly open: OpenGrimoires;
  readonly counts: EventCounts;
  readonly hasEssays: boolean;
  readonly activeEssays: number;
}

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

// What the rest of the replay starts from, in one query: the time, unless
// the caller gives one; when the user's health began and their time zone;
// every quest open to them, with its owner's time zone; how many essays
// those quests have; and how many events of each kind they have gained.
// Lifetime experience includes events from before health began. Slaying
// comes from replay.
async function readAccountFacts(
  db: Database,
  user: UserId,
  at?: Date,
): Promise<AccountFacts> {
  const owner = alias(users, "owner");
  const counted = db
    .select({
      event: events.event,
      count: sql<number>`count(*)::int`.as("count"),
    })
    .from(events)
    .where(eventOwnedBy(user))
    .groupBy(events.event)
    .as("counted");
  // One row for each open quest, or a single row without a quest.
  const rows = await db
    .select({
      now: databaseInstant(at).mapWith(users.healthSince),
      since: users.healthSince,
      timeZone: users.timeZone,
      counts: sql<Readonly<
        Record<string, number>
      > | null>`(select jsonb_object_agg(${counted.event}, ${counted.count}) from ${counted})`,
      questId: quests.id,
      questStatus: quests.status,
      questTimeZone: owner.timeZone,
      essays: db.$count(
        passages,
        and(eq(passages.questId, quests.id), eq(passages.type, "essay")),
      ),
    })
    .from(users)
    .leftJoin(quests, grimoireOpenTo(user))
    .leftJoin(owner, eq(owner.id, quests.userId))
    .where(eq(users.id, user));
  const [me] = rows;
  const now = at ?? me?.now ?? (await databaseNow(db));
  return {
    now,
    since: me?.since ?? now,
    timeZone: me?.timeZone ?? "UTC",
    open: new Map(
      rows.flatMap(({ questId, questTimeZone }) => {
        const id = parseGrimoireId(questId ?? "");
        if (id === undefined || questTimeZone === null) {
          return [];
        }
        return [[id, questTimeZone]];
      }),
    ),
    counts: eventCounts(me?.counts ?? null),
    hasEssays: rows.some(({ essays }) => essays > 0),
    activeEssays: rows
      .filter(({ questStatus }) => questStatus === "active")
      .reduce((total, { essays }) => total + essays, 0),
  };
}

export type { AccountFacts, OpenGrimoires };
export { readAccountFacts };
