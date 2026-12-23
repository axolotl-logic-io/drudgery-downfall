// Passages, tallies and check-offs for the tests that move them between quests.
import { and, asc, eq } from "drizzle-orm";
import type { Grimoire } from "@/domain/features/grimoires/grimoire.ts";
import type { Passage } from "@/domain/features/passages/passage.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { writeTallyDay } from "@/server/features/tallies/tally-writes.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { events } from "@/server/shared/db/tables/events.ts";
import { tasks } from "@/server/shared/db/tables/passages.ts";
import { requireTestCondition } from "../../support/test-condition.ts";
import {
  savedPassage,
  writeAndReadPassage,
} from "../../support/test-database/data-test-kit.ts";

function itemsOf({
  id,
}: Pick<Passage, "id">): Promise<(typeof tasks.$inferSelect)[]> {
  return getDb()
    .select()
    .from(tasks)
    .where(eq(tasks.listId, id))
    .orderBy(asc(tasks.position))
    .execute();
}

// Which task numbers of the quest have check-offs, oldest first.
async function checkedNumbers({ id }: Grimoire): Promise<string[]> {
  const rows = await getDb()
    .select({ source: events.source })
    .from(events)
    .where(and(eq(events.questId, id), eq(events.event, "checking-off")))
    .orderBy(asc(events.gainedAt));
  return rows.map(({ source }) => source);
}

// The quest's tally passage "Counts", with one tally that has a total.
async function counts(
  owner: UserId,
  questId: GrimoireId,
): Promise<{ readonly list: Passage; readonly tally: TaskId }> {
  const list = await savedPassage(owner, questId, {
    name: "Counts",
    type: "tally",
  });
  const added = await writeAndReadPassage(owner, questId, list.id, {
    kind: "add",
    text: "Words learned",
  });
  const tally = added.list?.tasks[0];
  requireTestCondition(tally !== undefined, "The tally was not saved");
  const total = await writeTallyDay(owner, questId, {
    id: tally.id,
    amount: "5",
  });
  requireTestCondition(total === "saved", "The total was not saved");
  return { list, tally: tally.id };
}

export { checkedNumbers, counts, itemsOf };
