import { and, eq, type SQL, sql } from "drizzle-orm";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type {
  SavedTallyDay,
  TallyChange,
} from "@/domain/features/tallies/tally.ts";
import type { GrimoireId, UserId } from "@/domain/shared/ids.ts";
import { GRIMOIRE_TODAY } from "@/server/shared/db/grimoire-today.ts";
import { lockGrimoires } from "@/server/shared/db/grimoire-write-lock.ts";
import { passageOpenTo, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { expireReads } from "@/server/shared/db/read-cache.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { writeTransaction } from "@/server/shared/db/write-transaction.ts";
import { AMOUNT_WHOLE_DIGITS, TALLY_DAYS } from "@/shared/constants/tallies.ts";

type TallyRefusal = "missing" | "out-of-range" | "too-large";
type TallyResult = SavedTallyDay | TallyRefusal;

interface DayWrite {
  readonly date: SQL<string>;
  readonly amount: SQL;
  readonly total: SQL;
}

function dayWrite(change: TallyChange): DayWrite {
  if (change.kind === "increment") {
    return {
      date: GRIMOIRE_TODAY,
      amount: sql`${change.amount}::numeric`,
      total: sql`${tallyDays.total} + excluded.total`,
    };
  }
  if (change.kind === "undo-increment") {
    return {
      date: sql`${change.date}::date`,
      amount: sql`-(${change.amount}::numeric)`,
      total: sql`${tallyDays.total} + excluded.total`,
    };
  }
  return {
    date: sql`${change.date}::date`,
    amount: sql`${change.total}::numeric`,
    total: sql`excluded.total`,
  };
}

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
                total: amount.as("total"),
              })
              .from(tally)
              .where(sql`${tally.isInRange}`),
          )
          .onConflictDoUpdate({
            target: [tallyDays.taskId, tallyDays.localDate],
            set: { total },
            setWhere: sql`abs(${total}) < ${10 ** AMOUNT_WHOLE_DIGITS}::numeric`,
          })
          .returning({ date: tallyDays.localDate }),
      );
      const [found] = await tx
        .with(tally, saved)
        .select({
          isInRange: tally.isInRange,
          savedOn: saved.date,
        })
        .from(tally)
        .leftJoin(saved, sql`true`);
      if (found === undefined) {
        return "missing";
      }
      if (!found.isInRange) {
        return "out-of-range";
      }
      if (found.savedOn === null) {
        return "too-large";
      }
      return { kind: "saved", date: found.savedOn };
    },
    user,
  );
  if (typeof result === "object") {
    expireReads({ accounts: [user], grimoires: [grimoireId] });
  } else if (result !== "too-large") {
    expireReads({ accounts: [user] });
  }
  return result;
}

export type { TallyRefusal, TallyResult };
export { writeTallyDay };
