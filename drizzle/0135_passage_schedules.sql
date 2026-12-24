-- Schedules move onto passages. Schedule passages and their activities are
-- dropped, not converted: deleting a passage also deletes its spells, their
-- notes and its Undo history through their foreign keys. The retired
-- activities tables, which no build reads since 0133, go too.
CREATE TABLE "passage_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"list_id" uuid NOT NULL,
	"days" integer[] NOT NULL,
	"start_minute" integer NOT NULL,
	"end_minute" integer NOT NULL,
	"color" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "passage_schedules_days_valid" CHECK (cardinality("passage_schedules"."days") > 0 and "passage_schedules"."days" <@ ARRAY[0,1,2,3,4,5,6]),
	CONSTRAINT "passage_schedules_minutes_valid" CHECK ("passage_schedules"."start_minute" >= 0 and "passage_schedules"."start_minute" < "passage_schedules"."end_minute" and "passage_schedules"."end_minute" < 1440),
	CONSTRAINT "passage_schedules_color_valid" CHECK ("passage_schedules"."color" in (0, 1, 2))
);
--> statement-breakpoint
DROP TABLE "activities" CASCADE;--> statement-breakpoint
DROP TABLE "activity_passages" CASCADE;--> statement-breakpoint
DROP TABLE "activity_tasks" CASCADE;--> statement-breakpoint
ALTER TABLE "lists" DROP CONSTRAINT "lists_type_valid";--> statement-breakpoint
DELETE FROM "lists" WHERE "type" = 'schedule';--> statement-breakpoint
ALTER TABLE "passage_schedules" ADD CONSTRAINT "passage_schedules_list_id_lists_id_fk" FOREIGN KEY ("list_id") REFERENCES "public"."lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "passage_schedules_list_idx" ON "passage_schedules" USING btree ("list_id");--> statement-breakpoint
ALTER TABLE "list_items" DROP COLUMN "activity";--> statement-breakpoint
ALTER TABLE "lists" ADD CONSTRAINT "lists_type_valid" CHECK ("lists"."type" in ('plain', 'task', 'quick-note', 'tally', 'date', 'zotero-collection', 'essay'));