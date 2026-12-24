-- Weeks start on Monday, not Sunday. A weekly task marked done for an earlier
-- week, from Home's table, was saved at noon on that week's Sunday, which now
-- ends the week before. Each of those marks moves to the next day, the Monday
-- its week starts on now. That day is in the same week by the old rule too, so
-- the live build reads the marks as before until the new one goes live.
--
-- A check-off made on a Sunday keeps its date, and now counts for the week that
-- Sunday ends. Only a mark for an earlier week has a recorded_at that differs
-- from its gained_at or, when it is older than recorded_at, is at noon exactly.
-- One older than check_off_cadence takes the cadence its task has now.
UPDATE "events" SET
  "gained_at" = CASE WHEN extract(dow FROM "marks"."gained") = 0
    THEN ("marks"."gained" + interval '1 day') AT TIME ZONE "marks"."time_zone"
    ELSE "events"."gained_at" END,
  "check_off_day" = CASE WHEN extract(dow FROM "events"."check_off_day") = 0
    THEN "events"."check_off_day" + 1
    ELSE "events"."check_off_day" END
FROM (
  SELECT "check_offs"."id", "zones"."time_zone",
    "check_offs"."gained_at" AT TIME ZONE "zones"."time_zone" AS "gained"
  FROM "events" AS "check_offs"
    JOIN "users" AS "authors" ON "authors"."id" = "check_offs"."user_id"
    LEFT JOIN "grimoires" ON "grimoires"."id" = "check_offs"."grimoire_id"
    LEFT JOIN "users" AS "owners" ON "owners"."id" = "grimoires"."user_id"
    LEFT JOIN "tasks" ON "tasks"."grimoire_id" = "check_offs"."grimoire_id"
      AND "tasks"."task_number"::text = "check_offs"."source"
      AND "tasks"."recurring"
    CROSS JOIN LATERAL (
      SELECT coalesce("owners"."time_zone", "authors"."time_zone") AS "time_zone"
    ) AS "zones"
  WHERE "check_offs"."event" = 'checking-off'
    AND coalesce("check_offs"."check_off_cadence", "tasks"."cadence") = 'weekly'
) AS "marks"
WHERE "events"."id" = "marks"."id"
  AND (
    "events"."recorded_at" <> "events"."gained_at"
    OR "marks"."gained"::time = '12:00'
  )
  AND (
    extract(dow FROM "marks"."gained") = 0
    OR extract(dow FROM "events"."check_off_day") = 0
  );
