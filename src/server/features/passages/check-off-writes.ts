import { type SQL, sql } from "drizzle-orm";
import type { SkirmishId } from "@/domain/features/skirmishes/skirmish.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { newCheckOff, takenBackCheckOff } from "@/server/features/experience/check-off-parts.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import {
  type InverseOf,
  SAVED_ROW,
  type SavedChange,
  saveTaskChange,
} from "@/server/features/passages/passage-inverse.ts";
import { settleSkirmish, skirmishToHit } from "@/server/features/skirmishes/skirmish-hits.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import type { LockedTask } from "@/server/shared/db/goal-write-lock.ts";

interface CheckOffChange {
  readonly checkedOff: boolean;
  /** An earlier day that a habit was done on, instead of today. */
  readonly pastDay?: LocalDate | undefined;
  readonly now?: Date | undefined;
}

function checkOffAdded(
  user: UserId,
  { task, timeZone }: LockedTask,
  { pastDay, now, skirmish }: CheckOffChange & { readonly skirmish: SkirmishId | undefined },
): SQL {
  return newCheckOff(user, {
    source: String(task.taskNumber),
    cadence: task.recurring ? task.cadence : undefined,
    gainedAt:
      pastDay === undefined
        ? databaseInstant(now)
        : sql`(${pastDay}::date + time '12:00') at time zone ${timeZone}`,
    recordedAt: databaseInstant(now),
    day: pastDay,
    skirmish,
  });
}

/** A habit's check-offs are its record, so its row stays as it is. */
function changedColumns({ task, today }: LockedTask, checkedOff: boolean): SQL {
  if (task.recurring) {
    return sql`text = text`;
  }
  return sql`checked_off = ${checkedOff}, checked_off_on = ${checkedOff ? today : null}::date`;
}

/**
 * Checks off a task, or adds another time to a habit. Taking a check-off back
 * removes the latest one, and for a habit only from the given day.
 */
async function checkOff(
  tx: Transaction,
  user: UserId,
  locked: LockedTask,
  change: CheckOffChange,
): Promise<SavedChange | "missing" | "unchanged"> {
  const { task, today, timeZone, fighters } = locked;
  const { checkedOff, pastDay } = change;
  if (task.taskNumber === null || (!task.recurring && task.checkedOff === checkedOff)) {
    return "unchanged";
  }
  if (!checkedOff || pastDay !== undefined) {
    await saveEndedFights(tx, fighters);
  }
  // A monster in a skirmish is hit only by what happens now.
  const skirmish = checkedOff && pastDay === undefined ? await skirmishToHit(tx, user) : undefined;
  const event = checkedOff
    ? checkOffAdded(user, locked, { ...change, skirmish })
    : takenBackCheckOff(
        String(task.taskNumber),
        task.recurring ? { day: pastDay ?? today, timeZone } : undefined,
      );
  const side: keyof InverseOf<"check"> = checkedOff ? "checkOffAfter" : "checkOff";
  const saved = await saveTaskChange(tx, user, task, {
    inverse: { kind: "check", before: task },
    parts: sql`
      ${event},
      task as (
        update tasks
        set ${changedColumns(locked, checkedOff)}
        where id = ${task.id} and goal_id = (select id from open_goal)
          and (${!task.recurring}::boolean or exists (select from saved_check_off))
        returning jsonb_build_object('after', ${SAVED_ROW}) || coalesce(
          (select jsonb_build_object(${side}::text, saved) from saved_check_off),
          '{}'
        ) as saved
      )
    `,
  });
  if (typeof saved === "string") {
    return saved;
  }
  return { ...saved, affected: await settleSkirmish(tx, skirmish) };
}

export { checkOff };
