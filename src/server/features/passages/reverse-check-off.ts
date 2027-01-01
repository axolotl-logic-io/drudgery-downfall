import { type SQL, sql } from "drizzle-orm";
import type { InverseOf } from "@/server/features/passages/passage-inverse.ts";
import { CHECKED_OFF_NOW } from "@/server/shared/db/goal-today.ts";

function givenBack(checkOff: NonNullable<InverseOf<"check">["checkOff"]>): SQL {
  return sql`
    check_off as (
      insert into events (
        id, user_id, event, goal_id, source, gained_at, recorded_at,
        check_off_cadence, earned_goal_id, earned_source, check_off_day,
        gold, skirmish_id
      )
      select
        saved.id, "userId", event, "goalId", source, "gainedAt", "recordedAt",
        "checkOffCadence",
        (select id from goals where id = saved."earnedGoalId"),
        "earnedSource", "checkOffDay", gold,
        (select id from skirmishes where id = saved."skirmishId")
      from jsonb_to_recordset(${JSON.stringify([checkOff])}::jsonb) as saved (
        id uuid, "userId" uuid, event text, "goalId" uuid, source text,
        "gainedAt" timestamptz, "recordedAt" timestamptz,
        "checkOffCadence" text, "earnedGoalId" uuid, "earnedSource" text,
        "checkOffDay" date, gold integer, "skirmishId" uuid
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

function reversedCheckOff({ before, after, checkOff, checkOffAfter }: InverseOf<"check">): SQL {
  let event = sql``;
  if (checkOff !== undefined) {
    event = givenBack(checkOff);
  } else if (checkOffAfter !== undefined) {
    event = sql`
      check_off as (
        delete from events
        where id = ${checkOffAfter.id}
          and goal_id = (select goal_id from ready)
      ),
    `;
  }
  // A habit can be done again after the change that is undone. Only the
  // check-off that the change added has to be there still.
  const isStillAsLeft = after.recurring
    ? sql`(${checkOffAfter === undefined}::boolean or exists (
        select from events where id = ${checkOffAfter?.id ?? null}::uuid
      ))`
    : sql`${CHECKED_OFF_NOW} = ${after.checkedOff}`;
  return sql`
    ready as (
      select id, goal_id from tasks
      where id = ${after.id} and goal_id = (select id from open_goal)
        and task_number is not distinct from ${after.taskNumber}::integer
        and ${isStillAsLeft}
    ),
    ${event}
    task as (
      update tasks
      set
        checked_off = ${!before.recurring && before.checkedOff},
        checked_off_on = ${before.recurring ? null : before.checkedOffOn}::date
      where id = (select id from ready)
      returning id
    )
  `;
}

export { reversedCheckOff };
