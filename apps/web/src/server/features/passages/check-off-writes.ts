// The one way to check a task off now or uncheck it, from its passage, Home
// or Quick Add. It takes two statements: the lock of the task, and then
// checkOff, which saves everything the check-off changes.
import { sql } from "drizzle-orm";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  newCheckOff,
  takenBackCheckOff,
} from "@/server/features/experience/check-off-parts.ts";
import {
  type Inverse,
  SAVED_ROW,
  type SavedChange,
  type SavedRow,
  saveTaskChange,
} from "@/server/features/passages/passage-inverse.ts";
import type { Transaction } from "@/server/shared/db/client.ts";
import { checkedOffOn } from "@/server/shared/db/grimoire-today.ts";

// Checks a locked task off or unchecks it: its check-off, with the healing
// that others share, the task, its list's next version and the Undo.
// "missing", saving nothing, when the quest is no longer open to user.
async function checkOff(
  tx: Transaction,
  user: UserId,
  task: SavedRow,
  isCheckedOff: boolean,
): Promise<SavedChange | "missing" | "unchanged"> {
  // Only an item of a Tasks passage has a number and can be checked off.
  if (task.taskNumber === null || task.checkedOff === isCheckedOff) {
    return "unchanged";
  }
  const source = String(task.taskNumber);
  let event = takenBackCheckOff(source);
  let side: keyof Inverse = "checkOff";
  if (isCheckedOff) {
    let cadence: SavedRow["cadence"] | undefined;
    if (task.recurring) {
      ({ cadence } = task);
    }
    event = newCheckOff(user, { source, cadence });
    side = "checkOffAfter";
  }
  return await saveTaskChange(tx, user, task, {
    inverse: { kind: "check", before: task },
    parts: sql`
      ${event},
      task as (
        update list_items
        set
          checked_off = ${isCheckedOff},
          checked_off_on = ${checkedOffOn({ checkedOff: isCheckedOff })}
        where id = ${task.id} and quest_id = (select id from open_quest)
        returning jsonb_build_object('after', ${SAVED_ROW}) || coalesce(
          (select jsonb_build_object(${side}::text, saved) from saved_check_off),
          '{}'
        ) as saved
      )
    `,
  });
}

export { checkOff };
