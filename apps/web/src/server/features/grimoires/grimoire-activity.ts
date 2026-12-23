// When something last happened in a grimoire, for a query that reads quests.
import { and, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { eventOwnedBy, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { quests } from "@/server/shared/db/tables/grimoires.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

// The outer quest of a correlated subquery, written in full so the
// subquery refers to it.
const OUTER_GRIMOIRE: SQL = sql.raw(`"quests"."id"`);

// The newest of the quest's start, a task added, or the user's own activity
// in the quest.
function lastActive(user: UserId): SQL<Date> {
  const taskAdded = new QueryBuilder()
    .select({ time: sql`max(${tasks.createdAt})` })
    .from(tasks)
    .where(and(sql`${tasks.questId} = ${OUTER_GRIMOIRE}`, taskOpenTo(user)));
  const event = new QueryBuilder()
    .select({ time: sql`max(${events.gainedAt})` })
    .from(events)
    .where(and(sql`${events.questId} = ${OUTER_GRIMOIRE}`, eventOwnedBy(user)));
  return sql`greatest(${quests.createdAt}, (${taskAdded}), (${event}))`.mapWith(
    quests.createdAt,
  );
}

export { lastActive, OUTER_GRIMOIRE };
