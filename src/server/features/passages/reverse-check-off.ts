// Undo of a check-off or an uncheck: parts of the statement that
// src/server/features/passages/reverse-task.ts builds.
import { type SQL, sql } from "drizzle-orm";
import type { InverseOf } from "@/server/features/passages/passage-inverse.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/grimoire-today.ts";

// Gives the check-off back to its author, with its healing. A deleted grimoire
// is no longer where it was earned, as in the check-offs that stayed.
function givenBack(checkOff: NonNullable<InverseOf<"check">["checkOff"]>): SQL {
  return sql`
    check_off as (
      insert into events (
        id, user_id, event, grimoire_id, source, gained_at, recorded_at,
        check_off_cadence, earned_grimoire_id, earned_source, check_off_day
      )
      select
        saved.id, "userId", event, "grimoireId", source, "gainedAt", "recordedAt",
        "checkOffCadence",
        (select id from grimoires where id = saved."earnedGrimoireId"),
        "earnedSource", "checkOffDay"
      from jsonb_to_recordset(${JSON.stringify([checkOff])}::jsonb) as saved (
        id uuid, "userId" uuid, event text, "grimoireId" uuid, source text,
        "gainedAt" timestamptz, "recordedAt" timestamptz,
        "checkOffCadence" text, "earnedGrimoireId" uuid, "earnedSource" text,
        "checkOffDay" date
      )
        cross join ready
      on conflict do nothing
      returning id
    ),
    healing as (
      insert into shared_healing (user_id, event_id)
      select recipient::uuid, check_off.id
      from check_off
        cross join jsonb_array_elements_text(
          ${JSON.stringify(checkOff.recipients)}::jsonb
        ) as recipient
    ),
  `;
}

// The parts that check the task again or uncheck it, while it still has the
// number and the check-off state that the change saved.
function reversedCheckOff({
  before,
  after,
  checkOff,
  checkOffAfter,
}: InverseOf<"check">): SQL {
  let event = sql``;
  if (checkOff !== undefined) {
    event = givenBack(checkOff);
  } else if (checkOffAfter !== undefined) {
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
        and ${CHECKED_OFF_NOW} = ${after.checkedOff}
    ),
    ${event}
    task as (
      update tasks
      set
        checked_off = ${before.checkedOff},
        checked_off_on = ${before.checkedOffOn}::date
      where id = (select id from ready)
      returning id
    )
  `;
}

export { reversedCheckOff };
