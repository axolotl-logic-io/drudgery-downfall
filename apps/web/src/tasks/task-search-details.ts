import { type SQL, sql } from "drizzle-orm";
import { listItems } from "@/db/tables/lists.ts";
import type { QuestId, UserId } from "@/ids.ts";
import { checkedOffOnDate, QUEST_TODAY } from "@/lists/quest-today.ts";
import { readTaskHistory } from "@/streaks/streak-store.ts";
import { type Cadence, streakLengths } from "@/streaks/streaks.ts";

interface Repeats {
  readonly cadence: Cadence;
  readonly streak: number;
}

interface TaskDetails {
  readonly text: string;
  readonly done: boolean;
  readonly quest: { readonly id: QuestId };
  readonly number: number | null;
  readonly createdAt: Date;
  readonly recurring: boolean;
  readonly cadence: Cadence;
}

function taskSearchColumns(today: SQL<string> = QUEST_TODAY): {
  readonly number: typeof listItems.taskNumber;
  readonly createdAt: typeof listItems.createdAt;
  readonly recurring: typeof listItems.recurring;
  readonly cadence: typeof listItems.cadence;
  readonly done: SQL<boolean>;
  readonly earlier: SQL<boolean>;
} {
  return {
    number: listItems.taskNumber,
    createdAt: listItems.createdAt,
    recurring: listItems.recurring,
    cadence: listItems.cadence,
    done: checkedOffOnDate(today).mapWith(Boolean),
    earlier:
      sql`(${listItems.checkedOff} and not ${listItems.recurring} and ${listItems.checkedOffOn} is distinct from ${today})`.mapWith(
        Boolean,
      ),
  };
}

// Reads check-off history once per quest, for the recurring tasks found.
async function withTaskRepeats<Task extends TaskDetails>(
  user: UserId,
  now: Date,
  found: readonly Task[],
): Promise<(Task & { readonly repeats: Repeats | undefined })[]> {
  const questIds = new Set(
    found.filter(({ recurring }) => recurring).map(({ quest }) => quest.id),
  );
  const histories = new Map(
    await Promise.all(
      [...questIds].map(
        async (id) => [id, await readTaskHistory(user, id, now)] as const,
      ),
    ),
  );
  return found.map((task) => {
    const { number, recurring, cadence } = task;
    const history = histories.get(task.quest.id);
    if (!recurring || number === null || history === undefined) {
      return { ...task, repeats: undefined };
    }
    const lengths = streakLengths(history, [{ ...task, number }]);
    return { ...task, repeats: { cadence, streak: lengths.get(number) ?? 0 } };
  });
}

export type { Repeats };
export { taskSearchColumns, withTaskRepeats };
