// Undo and Redo of a check-off or an uncheck: parts of the statement that
// src/server/features/passages/reverse-task.ts builds.
import { type SQL, sql } from "drizzle-orm";
import type {
  Inverse,
  SavedRow,
} from "@/server/features/passages/passage-inverse.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/grimoire-today.ts";

// The check-off that reversing the change gives back, if any.
function restoredCheckOff({
  after,
  checkOff,
  checkOffAfter,
}: Inverse): Inverse["checkOff"] {
  if (after?.checkedOff === true || checkOff?.id === checkOffAfter?.id) {
    return undefined;
  }
  return checkOff;
}

// Gives the check-off back to its author, with its healing, when they still
// have accounts. The statement that locks the change locks them too. A deleted
// grimoire is no longer where it was earned, as in the check-offs that stayed.
function givenBack(checkOff: NonNullable<Inverse["checkOff"]>): SQL {
  const { recipients = [], recordedAt, gainedAt } = checkOff;
  const saved = JSON.stringify([
    { ...checkOff, recordedAt: recordedAt ?? gainedAt },
  ]);
  return sql`
    check_off as (
      insert into events (
        id, user_id, event, grimoire_id, source, gained_at, recorded_at,
        check_off_cadence, earned_grimoire_id, earned_source, check_off_day
      )
      select
        saved.id, users.id, event, "questId", source, "gainedAt", "recordedAt",
        "checkOffCadence",
        (select id from grimoires where id = saved."earnedQuestId"),
        "earnedSource", "checkOffDay"
      from jsonb_to_recordset(${saved}::jsonb) as saved (
        id uuid, "userId" uuid, event text, "questId" uuid, source text,
        "gainedAt" timestamptz, "recordedAt" timestamptz,
        "checkOffCadence" text, "earnedQuestId" uuid, "earnedSource" text,
        "checkOffDay" date
      )
        join users on users.id = saved."userId"
        cross join ready
      on conflict do nothing
      returning id
    ),
    healing as (
      insert into shared_healing (user_id, event_id)
      select users.id, check_off.id
      from check_off join users on users.id in (
        select jsonb_array_elements_text(
          ${JSON.stringify(recipients)}::jsonb
        )::uuid
      )
    ),
  `;
}

// The parts that check the task again or uncheck it, while it still has the
// number and the check-off state that the change saved. An older inverse has
// the same check-off on both sides, and then the events stay as they are.
function reversedCheckOff(
  inverse: Inverse,
  { before, after }: { readonly before: SavedRow; readonly after: SavedRow },
): SQL {
  const { redo, checkOff, checkOffAfter } = inverse;
  // Redo needs the row as Undo left it, even when its period has passed.
  const isAsSaved =
    redo === true
      ? sql`checked_off = ${after.checkedOff}
      and checked_off_on is not distinct from ${after.checkedOffOn}::date`
      : sql`${CHECKED_OFF_NOW} = ${after.checkedOff}`;
  const restored = restoredCheckOff(inverse);
  let event = sql``;
  if (restored !== undefined) {
    event = givenBack(restored);
  } else if (
    after.checkedOff &&
    checkOffAfter !== undefined &&
    checkOffAfter.id !== checkOff?.id
  ) {
    event = sql`
      check_off as (
        delete from events
        where id = ${checkOffAfter.id}
          and grimoire_id = (select grimoire_id from ready)
      ),
    `;
  }
  return sql`
    ready as (
      select id, grimoire_id from tasks
      where id = ${after.id} and grimoire_id = (select id from open_grimoire)
        and task_number is not distinct from ${after.taskNumber}::integer
        and ${isAsSaved}
    ),
    ${event}
    task as (
      update tasks
      set
        checked_off = ${before.checkedOff},
        checked_off_on = ${before.checkedOffOn}::date
      where id = (select id from ready)
      returning '{}'::jsonb as saved
    )
  `;
}

export { restoredCheckOff, reversedCheckOff };
