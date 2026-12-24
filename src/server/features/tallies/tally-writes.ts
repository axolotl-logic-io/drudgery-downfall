// The tallies of a grimoire's tally passages and their totals on each date
// (src/domain/features/tallies/tally.ts). Increments and day totals earn no
// experience, and stay outside a passage's undo.

import { and, eq, sql } from "drizzle-orm";
import { TALLY_DAYS } from "@/constants/features/tallies/tallies.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { GRIMOIRE_TODAY } from "@/server/shared/db/grimoire-today.ts";
import {
  passageOpenTo,
  tallyDayOpenTo,
  taskOpenTo,
} from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { addDays } from "@/util/shared/local-date.ts";

// What a change to a tally found: saved; no such tally open to the user;
// a date outside the last TALLY_DAYS up to the grimoire's today; or a total
// past what a day can hold.
type TallyResult = "saved" | "missing" | "out-of-range" | "too-large";

// Sets a tally's total on a date, or without one adds to its total on the
// grimoire's today. The date must be one of the last TALLY_DAYS up to that
// today, and the new total must fit a day.
async function writeTallyDay(
  user: UserId,
  grimoireId: GrimoireId,
  change: {
    readonly id: TaskId;
    readonly date?: LocalDate | undefined;
    readonly amount: string;
  },
): Promise<TallyResult> {
  const result = await writeTransaction(
    "writeTallyDay",
    async (tx): Promise<TallyResult> => {
      const [tally] = await tx
        .select({ today: sql<string>`${GRIMOIRE_TODAY}::text` })
        .from(tasks)
        .innerJoin(passages, eq(passages.id, tasks.passageId))
        .where(
          and(
            eq(tasks.id, change.id),
            eq(tasks.grimoireId, grimoireId),
            taskOpenTo(user),
            passageOpenTo(user),
            eq(passages.type, "tally"),
          ),
        )
        .for("update", { of: tasks });
      if (tally === undefined) {
        return "missing";
      }
      const date = change.date ?? tally.today;
      if (date > tally.today || date < addDays(tally.today, 1 - TALLY_DAYS)) {
        return "out-of-range";
      }
      const total =
        change.date === undefined
          ? sql`${tallyDays.total} + excluded.total`
          : sql`excluded.total`;
      const saved = await tx
        .insert(tallyDays)
        .values({
          grimoireId,
          taskId: change.id,
          localDate: date,
          total: change.amount,
        })
        .onConflictDoUpdate({
          target: [tallyDays.taskId, tallyDays.localDate],
          set: { total },
          setWhere: sql`${tallyDayOpenTo(user)} and abs(${total}) < 1e12`,
        })
        .returning({ total: tallyDays.total });
      if (saved.length === 0) {
        return "too-large";
      }
      return "saved";
    },
  );
  if (result === "saved") {
    expireReads({ accounts: [user], grimoires: [grimoireId] });
  } else if (result === "missing" || result === "out-of-range") {
    // The page is out of date, so its reads expire to show the tallies and
    // the days there are now.
    expireReads({ accounts: [user] });
  }
  return result;
}

export type { TallyResult };
export { writeTallyDay };
