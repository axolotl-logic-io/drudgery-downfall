import { sql } from "drizzle-orm";
import type { TaskId } from "@/domain/features/passages/task.ts";
import type { UserId } from "@/domain/shared/ids.ts";
import type { LocalDate } from "@/domain/shared/local-date.ts";
import { saveTaskChange } from "@/server/features/passages/passage-inverse.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { lockTask, type PassageAddress } from "@/server/shared/db/goal-write-lock.ts";
import { saveChange, type WriteResult } from "@/server/shared/db/save-change.ts";
import { EARLIEST_DAY } from "@/shared/constants/time.ts";

interface FinishDay extends PassageAddress {
  readonly id: TaskId;
  readonly date: LocalDate;
}

type FinishDayRefusal = "missing" | "out-of-range";

async function finishWithin(
  tx: Transaction,
  user: UserId,
  { date, ...address }: FinishDay,
  now: Date | undefined,
): Promise<WriteResult<FinishDayRefusal>> {
  const locked = await lockTask(tx, user, address, now);
  if (locked === undefined || locked.task.recurring || !locked.task.checkedOff) {
    return { kind: "missing" };
  }
  const { task, today } = locked;
  if (date > today || date < EARLIEST_DAY) {
    return { kind: "out-of-range" };
  }
  // The check-off keeps the moment it was made. Fights and the order of check-offs
  // use that moment, so they stay as they were.
  const saved = await saveTaskChange(tx, user, task, {
    parts: sql`
      check_off as (
        update events
        set check_off_day = ${date}::date
        where id = (
          select id from events
          where goal_id = (select id from open_goal)
            and event = 'checking-off'
            and source = ${String(task.taskNumber)}
          order by gained_at desc, id desc
          limit 1
        )
      ),
      task as (
        update tasks
        set checked_off_on = ${date}::date
        where id = ${task.id} and goal_id = (select id from open_goal)
        returning id
      )
    `,
  });
  return { kind: typeof saved === "string" ? "missing" : "saved" };
}

/** Changes the day that a checked-off one-off task was finished on. */
function setFinishDay(
  user: UserId,
  change: FinishDay,
  now?: Date,
): Promise<WriteResult<FinishDayRefusal>> {
  const changed = { accounts: [user], goals: [change.goalId] };
  return saveChange({ name: "setFinishDay", user, changed }, (tx) =>
    finishWithin(tx, user, change, now),
  );
}

export { setFinishDay };
