import { and, asc, eq } from "drizzle-orm";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";

function tasksOf({ id }: Pick<Passage, "id">): Promise<(typeof tasks.$inferSelect)[]> {
  return getDb()
    .select()
    .from(tasks)
    .where(eq(tasks.passageId, id))
    .orderBy(asc(tasks.position))
    .execute();
}

async function checkedNumbers({ id }: Goal): Promise<string[]> {
  const rows = await getDb()
    .select({ source: events.source })
    .from(events)
    .where(and(eq(events.goalId, id), eq(events.event, "checking-off")))
    .orderBy(asc(events.gainedAt));
  return rows.map(({ source }) => source);
}

export { checkedNumbers, tasksOf };
