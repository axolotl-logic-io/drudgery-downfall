-- Home's Daily, Weekly and Monthly tasks widgets become one Recurring tasks
-- widget. Whoever pinned any of the three has the new one pinned once, in the
-- place and row of the first, and keeps their other pins as they were. Until
-- the new build goes live, the live one doesn't know the new widget and shows
-- those people no pins.
UPDATE "users" SET "home_pins" = (
  SELECT jsonb_agg(
    CASE WHEN "retired" THEN jsonb_set("pin", '{id}', '"recurring"') ELSE "pin" END
    ORDER BY "place"
  )
  FROM (
    SELECT "pin", "place", "retired",
      row_number() OVER (PARTITION BY "retired" ORDER BY "place") AS "nth"
    FROM jsonb_array_elements("users"."home_pins") WITH ORDINALITY AS "pins"("pin", "place"),
      LATERAL (SELECT coalesce("pin"->>'id' IN ('daily', 'weekly', 'monthly'), false)) AS "kinds"("retired")
  ) AS "marked"
  WHERE NOT "retired" OR "nth" = 1
)
WHERE jsonb_typeof("home_pins") = 'array'
  AND (
    "home_pins" @> '[{"id":"daily"}]'::jsonb
    OR "home_pins" @> '[{"id":"weekly"}]'::jsonb
    OR "home_pins" @> '[{"id":"monthly"}]'::jsonb
  );
