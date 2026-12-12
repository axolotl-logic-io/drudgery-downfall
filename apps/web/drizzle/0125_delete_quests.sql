ALTER TABLE "quests" DROP CONSTRAINT "quests_status_revision_valid";--> statement-breakpoint
ALTER TABLE "quests" DROP CONSTRAINT "quests_status_valid";--> statement-breakpoint
ALTER TABLE "quests" DROP COLUMN "status_revision";--> statement-breakpoint
UPDATE "quests" SET "status" = 'deleted' WHERE "status" IN ('completed', 'abandoned');--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_status_valid" CHECK ("quests"."status" in ('active', 'deleted'));
