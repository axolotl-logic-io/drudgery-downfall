// The tallies of a grimoire's tally passages and their totals on each date
// (src/domain/features/tallies/tally.ts). Increments and day totals earn no
// experience, and stay outside a passage's undo.

import { and, eq, type SQL, sql } from "drizzle-orm";
import {
  AMOUNT_WHOLE_DIGITS,
  TALLY_DAYS,
} from "@/constants/features/tallies/tallies.ts";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { TallyChange } from "@/domain/features/tallies/tally.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { GRIMOIRE_TODAY } from "@/server/shared/db/grimoire-today.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { passageOpenTo, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";

// What a change to a tally found: saved; no such tally open to the user;
// a date outside the last TALLY_DAYS up to the grimoire's today; or a total
// past what a day can hold.
type TallyResult = "saved" | "missing" | "out-of-range" | "too-large";

interface DayWrite {
  readonly date: SQL<string>;
  readonly amount: string;
  // The new total of a date that already has one.
  readonly total: SQL;
}

function dayWrite(change: TallyChange): DayWrite {
  if (change.kind === "increment") {
    return {
      date: GRIMOIRE_TODAY,
      amount: change.amount,
      total: sql`${tallyDays.total} + excluded.total`,
    };
  }
  return {
    date: sql`${change.date}::date`,
    amount: change.total,
    total: sql`excluded.total`,
  };
}

// Sets a tally's total on a date, or adds to its total on the grimoire's today.
// The date must be one of the last TALLY_DAYS up to that today, and the new
// total must fit a day.
async function writeTallyDay(
  user: UserId,
  grimoireId: GrimoireId,
  change: TallyChange & { readonly id: TaskId },
): Promise<TallyResult> {
  const { date, amount, total } = dayWrite(change);
  const result = await writeTransaction(
    "writeTallyDay",
    async (tx): Promise<TallyResult> => {
      if ((await lockGrimoires(tx, user, [grimoireId])) === "missing") {
        return "missing";
      }
      const tally = tx.$with("tally").as(
        tx
          .select({
            date: date.as("date"),
            isInRange:
              sql<boolean>`${date} between ${GRIMOIRE_TODAY} - ${TALLY_DAYS - 1}::int and ${GRIMOIRE_TODAY}`.as(
                "is_in_range",
              ),
          })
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
          ),
      );
      const saved = tx.$with("saved").as(
        tx
          .insert(tallyDays)
          .select(
            tx
              .select({
                grimoireId: sql`${grimoireId}::uuid`.as("grimoire_id"),
                taskId: sql`${change.id}::uuid`.as("task_id"),
                localDate: tally.date,
                total: sql`${amount}::numeric`.as("total"),
              })
              .from(tally)
              .where(sql`${tally.isInRange}`),
          )
          .onConflictDoUpdate({
            target: [tallyDays.taskId, tallyDays.localDate],
            set: { total },
            setWhere: sql`abs(${total}) < ${10 ** AMOUNT_WHOLE_DIGITS}::numeric`,
          })
          .returning({ total: tallyDays.total }),
      );
      const [found] = await tx
        .with(tally, saved)
        .select({
          isInRange: tally.isInRange,
          isSaved: sql<boolean>`exists (select from ${saved})`,
        })
        .from(tally);
      if (found === undefined) {
        return "missing";
      }
      if (!found.isInRange) {
        return "out-of-range";
      }
      if (!found.isSaved) {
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
