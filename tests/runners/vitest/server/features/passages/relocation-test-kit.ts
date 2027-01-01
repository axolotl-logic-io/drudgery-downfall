import { and, asc, eq } from "drizzle-orm";
import { requireTestCondition } from "#tests/shared/condition-test-kit.ts";
import { writeAndReadPassage } from "#tests/shared/test-database/data-test-kit.ts";
import { startingPassages } from "#tests/shared/test-database/page-reads-test-kit.ts";
import type { Goal } from "@/domain/features/goals/goal.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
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

async function counts(
  owner: UserId,
  goalId: GoalId,
): Promise<{ readonly passage: Passage; readonly tally: TaskId }> {
  const { tallies: passage } = await startingPassages(owner, goalId);
  const added = await writeAndReadPassage(owner, goalId, passage.id, {
    kind: "add",
    text: "Words learned",
  });
  const tally = added.passage?.tasks[0];
  requireTestCondition(tally !== undefined, "The tally was not saved");
  const total = await writeTallyDay(owner, goalId, {
    kind: "increment",
    id: tally.id,
    amount: "5",
  });
  requireTestCondition(typeof total === "object", "The total was not saved");
  return { passage, tally: tally.id };
}

export { checkedNumbers, counts, tasksOf };
