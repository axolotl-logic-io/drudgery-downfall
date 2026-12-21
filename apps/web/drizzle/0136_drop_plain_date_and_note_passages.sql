-- Plain, Dates and Notes passages are retired and deleted, not converted.
-- Deleting a passage also deletes its tasks, their notes, its schedules and
-- its Undo history through their foreign keys. Experience events stay, as
-- they do when a grimoire is deleted. Undo steps elsewhere that would move
-- a task back into a deleted passage are dropped, tally days kept for the
-- deleted tasks go, grimoire pins stop showing the deleted passages, and
-- Home pins lose the retired Coming Up section. Only Dates tasks had a day.
ALTER TABLE "lists" DROP CONSTRAINT "lists_type_valid";--> statement-breakpoint
UPDATE "list_changes" SET "inverse" = NULL
WHERE "inverse" IS NOT NULL AND EXISTS (
  SELECT 1 FROM "lists"
  WHERE "lists"."type" IN ('plain', 'quick-note', 'date')
    AND "lists"."id"::text IN (
      "list_changes"."inverse"->'before'->>'listId',
      "list_changes"."inverse"->'after'->>'listId'
    )
);--> statement-breakpoint
DELETE FROM "tally_days" WHERE "list_item_id" IN (
  SELECT "list_items"."id" FROM "list_items"
  INNER JOIN "lists" ON "lists"."id" = "list_items"."list_id"
  WHERE "lists"."type" IN ('plain', 'quick-note', 'date')
);--> statement-breakpoint
UPDATE "library_pins" SET "shown_list_ids" = ARRAY(
  SELECT "shown"."id" FROM unnest("library_pins"."shown_list_ids") WITH ORDINALITY AS "shown"("id", "place")
  WHERE NOT EXISTS (
    SELECT 1 FROM "lists"
    WHERE "lists"."id" = "shown"."id" AND "lists"."type" IN ('plain', 'quick-note', 'date')
  )
  ORDER BY "shown"."place"
)
WHERE "shown_list_ids" IS NOT NULL;--> statement-breakpoint
DELETE FROM "lists" WHERE "type" IN ('plain', 'quick-note', 'date');--> statement-breakpoint
UPDATE "users" SET "home_pins" = (
  SELECT coalesce(jsonb_agg("pin" ORDER BY "place"), '[]'::jsonb)
  FROM jsonb_array_elements("users"."home_pins") WITH ORDINALITY AS "pins"("pin", "place")
  WHERE "pin"->>'id' IS DISTINCT FROM 'coming-up'
)
WHERE jsonb_typeof("home_pins") = 'array'
  AND "home_pins" @> '[{"id":"coming-up"}]'::jsonb;--> statement-breakpoint
ALTER TABLE "list_items" DROP COLUMN "day";--> statement-breakpoint
ALTER TABLE "lists" ADD CONSTRAINT "lists_type_valid" CHECK ("lists"."type" in ('task', 'tally', 'zotero-collection', 'essay'));
