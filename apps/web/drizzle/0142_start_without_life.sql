-- A new user starts with no grimoires, so no grimoire is marked as Life.
-- Existing Lives stay as ordinary grimoires with everything in them, and
-- keep their pins. The build that is live while this runs can't read
-- grimoires until the new one replaces it, which the owner accepted.
DROP TRIGGER "quests_pin_new_life" ON "quests";--> statement-breakpoint
DROP FUNCTION "pin_new_life"();--> statement-breakpoint
DROP INDEX "quests_life_user_idx";--> statement-breakpoint
ALTER TABLE "quests" DROP COLUMN "life";
