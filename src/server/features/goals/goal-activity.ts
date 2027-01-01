import { and, eq, type SQL, sql } from "drizzle-orm";
import { QueryBuilder } from "drizzle-orm/pg-core";
import type { UserId } from "@/domain/shared/ids.ts";
import { eventOwnedBy, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { goals } from "@/server/shared/db/tables/goals.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

function lastActive(user: UserId): SQL<Date> {
  const taskAdded = new QueryBuilder()
    .select({ time: sql`max(${tasks.createdAt})` })
    .from(tasks)
    .where(and(eq(tasks.goalId, goals.id), taskOpenTo(user)));
  const event = new QueryBuilder()
    .select({ time: sql`max(${events.gainedAt})` })
    .from(events)
    .where(and(eq(events.goalId, goals.id), eventOwnedBy(user)));
  return sql`greatest(${goals.createdAt}, (${taskAdded}), (${event}))`.mapWith(goals.createdAt);
}

export { lastActive };
