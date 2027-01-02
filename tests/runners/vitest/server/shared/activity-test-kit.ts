import { eq } from "drizzle-orm";
import type { EventKind } from "@/domain/features/health/event-kind.ts";
import type { Activity } from "@/domain/features/health/health.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import { replayFrom } from "@/server/features/health/activity-replay.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import { events } from "@/server/shared/db/tables/events.ts";

async function readActivity(user: UserId, now: Date): Promise<Activity> {
  const { activity } = await replayFrom(getDb(), user, {
    clock: databaseInstant(now),
  });
  return activity;
}

/** The gold of each event of one kind that a user has. */
async function goldOf(user: UserId, kind: EventKind): Promise<readonly number[]> {
  const rows = await getDb()
    .select({ event: events.event, gold: events.gold })
    .from(events)
    .where(eq(events.userId, user));
  return rows.flatMap(({ event, gold }) => (event === kind ? [gold] : []));
}

async function countOf(user: UserId, kind: EventKind): Promise<number> {
  return (await goldOf(user, kind)).length;
}

export { countOf, goldOf, readActivity };
