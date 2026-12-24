-- Passages no longer have schedules, so Home has no Today's schedule widget.
-- Whoever pinned it keeps their other pins as they were: the build that goes
-- live after this shows no pins at all to someone who still has it pinned.
-- The schedules themselves stay in passage_schedules, because the build that is
-- live while this runs reads them for every signed-in page.
UPDATE "users" SET "home_pins" = coalesce(
  (
    SELECT jsonb_agg("pin" ORDER BY "place")
    FROM jsonb_array_elements("users"."home_pins") WITH ORDINALITY AS "pins"("pin", "place")
    WHERE "pin"->>'id' IS DISTINCT FROM 'activities'
  ),
  '[]'::jsonb
)
WHERE jsonb_typeof("home_pins") = 'array'
  AND "home_pins" @> '[{"id":"activities"}]'::jsonb;
