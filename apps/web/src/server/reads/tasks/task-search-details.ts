import { type SQL, sql } from "drizzle-orm";
import {
  checkedOffOnDate,
  GRIMOIRE_TODAY,
} from "@/server/infrastructure/db/grimoire-today.ts";
import { spells } from "@/server/infrastructure/db/tables/passages.ts";
import { readTaskHistory } from "@/server/reads/streaks/streak-reads.ts";
import type { GrimoireId, UserId } from "@/shared/domain/ids.ts";
import {
  type Cadence,
  streakLengths,
} from "@/shared/domain/streaks/streaks.ts";

interface Repeats {
  readonly cadence: Cadence;
  readonly streak: number;
}

interface TaskDetails {
  readonly text: string;
  readonly done: boolean;
  readonly quest: { readonly id: GrimoireId };
  readonly number: number | null;
  readonly createdAt: Date;
  readonly recurring: boolean;
  readonly cadence: Cadence;
}

function taskSearchColumns(today: SQL<string> = GRIMOIRE_TODAY): {
  readonly number: typeof spells.taskNumber;
  readonly createdAt: typeof spells.createdAt;
  readonly recurring: typeof spells.recurring;
  readonly cadence: typeof spells.cadence;
  readonly done: SQL<boolean>;
  readonly earlier: SQL<boolean>;
} {
  return {
    number: spells.taskNumber,
    createdAt: spells.createdAt,
    recurring: spells.recurring,
    cadence: spells.cadence,
    done: checkedOffOnDate(today).mapWith(Boolean),
    earlier:
      sql`(${spells.checkedOff} and not ${spells.recurring} and ${spells.checkedOffOn} is distinct from ${today})`.mapWith(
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
