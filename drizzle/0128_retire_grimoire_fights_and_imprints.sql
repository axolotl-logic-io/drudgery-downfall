-- The fight foreign key also removes fighter records for retired fights.
DELETE FROM "fights"
WHERE "quest_id" IS NOT NULL
   OR "deadline" IS NOT NULL
   OR "monster" NOT IN ('skeleton', 'ghoul', 'draugr', 'revenant', 'wraith', 'lich');
--> statement-breakpoint
DELETE FROM "events" WHERE "event" = 'completing-quests';
--> statement-breakpoint
-- Keep the spell change so Undo still works. Remove its retired note data.
UPDATE "list_changes"
SET "inverse" = "inverse" - 'notes'
WHERE jsonb_typeof("inverse") = 'object' AND "inverse" ? 'notes';
--> statement-breakpoint
DELETE FROM "list_item_notes";
