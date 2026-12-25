// The one way to check a task off now or uncheck it, from its passage, Home
// or Quick Add. It takes two statements: the lock of the task, and then
// checkOff, which saves everything the check-off changes.
import { sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  newCheckOff,
  takenBackCheckOff,
} from "@/server/features/experience/check-off-parts.ts";
import { saveEndedFights } from "@/server/features/fights/fight-results.ts";
import {
  type InverseOf,
  SAVED_ROW,
  type SavedChange,
  saveTaskChange,
} from "@/server/features/passages/passage-inverse.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { databaseInstant } from "@/server/shared/db/database-clock.ts";
import type { LockedTask } from "@/server/shared/db/grimoire-write-lock.ts";

// Checks a locked task off or unchecks it: its check-off, with the healing that
// others share, the task, its passage's next version and the Undo.
// "missing", saving nothing, when the grimoire is no longer open to user.
async function checkOff(
  tx: Transaction,
  user: UserId,
  { task, today, fighters }: LockedTask,
  {
    checkedOff,
    now,
  }: { readonly checkedOff: boolean; readonly now?: Date | undefined },
): Promise<SavedChange | "missing" | "unchanged"> {
  // Only a task of a Tasks passage has a number and can be checked off.
  if (task.taskNumber === null || task.checkedOff === checkedOff) {
    return "unchanged";
  }
  const source = String(task.taskNumber);
  let event = takenBackCheckOff(source);
  let side: keyof InverseOf<"check"> = "checkOff";
  if (checkedOff) {
    let cadence: LockedTask["task"]["cadence"] | undefined;
    if (task.recurring) {
      ({ cadence } = task);
    }
    event = newCheckOff(user, {
      source,
      cadence,
      gainedAt: databaseInstant(now),
      recordedAt: databaseInstant(now),
    });
    side = "checkOffAfter";
  } else {
    await saveEndedFights(tx, fighters);
  }
  return await saveTaskChange(tx, user, task, {
    inverse: { kind: "check", before: task },
    parts: sql`
      ${event},
      task as (
        update tasks
        set
          checked_off = ${checkedOff},
          checked_off_on = ${checkedOff ? today : null}::date
        where id = ${task.id} and grimoire_id = (select id from open_grimoire)
        returning jsonb_build_object('after', ${SAVED_ROW}) || coalesce(
          (select jsonb_build_object(${side}::text, saved) from saved_check_off),
          '{}'
        ) as saved
      )
    `,
  });
}

export { checkOff };
