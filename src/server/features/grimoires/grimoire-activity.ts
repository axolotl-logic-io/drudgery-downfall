// When something last happened in a grimoire, for a query that reads grimoires.
import { and, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { eventOwnedBy, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

// The outer grimoire of a correlated subquery, written in full so the subquery
// refers to it.
const OUTER_GRIMOIRE: SQL = sql.raw(`"grimoires"."id"`);

// The newest of the grimoire's start, a task added, or the user's own activity
// in the grimoire.
function lastActive(user: UserId): SQL<Date> {
  const taskAdded = new QueryBuilder()
    .select({ time: sql`max(${tasks.createdAt})` })
    .from(tasks)
    .where(and(sql`${tasks.grimoireId} = ${OUTER_GRIMOIRE}`, taskOpenTo(user)));
  const event = new QueryBuilder()
    .select({ time: sql`max(${events.gainedAt})` })
    .from(events)
    .where(
      and(sql`${events.grimoireId} = ${OUTER_GRIMOIRE}`, eventOwnedBy(user)),
    );
  return sql`greatest(${grimoires.createdAt}, (${taskAdded}), (${event}))`.mapWith(
    grimoires.createdAt,
  );
}

export { lastActive, OUTER_GRIMOIRE };
