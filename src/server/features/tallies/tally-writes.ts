import { and, eq, type SQL, sql } from "drizzle-orm";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { SavedTallyDay, TallyChange } from "@/domain/features/tallies/tally.ts";
import type { GoalId, UserId } from "@/domain/shared/ids.ts";
import { GOAL_TODAY } from "@/server/shared/db/goal-today.ts";
import { lockGoals } from "@/server/shared/db/goal-write-lock.ts";
import { passageOpenTo, taskOpenTo } from "@/server/shared/db/owner-scope.ts";
import { saveChange } from "@/server/shared/db/save-change.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { AMOUNT_WHOLE_DIGITS } from "@/shared/constants/tallies.ts";
import { EARLIEST_DAY } from "@/shared/constants/time.ts";

type TallyRefusal = "missing" | "out-of-range" | "too-large";
type TallyResult = SavedTallyDay | { readonly kind: TallyRefusal };

interface DayWrite {
  readonly date: SQL<string>;
  readonly amount: SQL;
  readonly total: SQL;
}

function dayWrite(change: TallyChange): DayWrite {
  if (change.kind === "increment") {
    return {
      date: GOAL_TODAY,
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

/** Changes a tally's total for today or an earlier day. */
function writeTallyDay(
  user: UserId,
  goalId: GoalId,
  change: TallyChange & { readonly id: TaskId },
): Promise<TallyResult> {
  const { date, amount, total } = dayWrite(change);
  const changed = { accounts: [user], goals: [goalId] };
  return saveChange({ name: "writeTallyDay", user, changed }, async (tx): Promise<TallyResult> => {
    if ((await lockGoals(tx, user, [goalId])) === undefined) {
      return { kind: "missing" };
    }
    // Postgres can't read every day that the request can hold, such as one in the year 0.
    if (change.kind !== "increment" && change.date < EARLIEST_DAY) {
      return { kind: "out-of-range" };
    }
    const tally = tx.$with("tally").as(
      tx
        .select({
          date: date.as("date"),
          isInRange: sql<boolean>`${date} <= ${GOAL_TODAY}`.as("is_in_range"),
        })
        .from(tasks)
        .innerJoin(passages, eq(passages.id, tasks.passageId))
        .where(
          and(
            eq(tasks.id, change.id),
            eq(tasks.goalId, goalId),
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
              goalId: sql`${goalId}::uuid`.as("goal_id"),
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
      return { kind: "missing" };
    }
    if (!found.isInRange) {
      return { kind: "out-of-range" };
    }
    if (found.savedOn === null) {
      return { kind: "too-large" };
    }
    return { kind: "saved", date: found.savedOn };
  });
}

export type { TallyRefusal, TallyResult };
export { writeTallyDay };
