CREATE TABLE "passage_snoozes" (
	"user_id" uuid NOT NULL,
	"passage_id" uuid NOT NULL,
	"snoozed_on" date NOT NULL
);
--> statement-breakpoint
ALTER TABLE "passages" ADD COLUMN "days" integer[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "days" integer[] DEFAULT '{1,2,3,4,5,6,7}' NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "aim_times" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "scheduled_since" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "passage_snoozes" ADD CONSTRAINT "passage_snoozes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "passage_snoozes" ADD CONSTRAINT "passage_snoozes_passage_id_passages_id_fk" FOREIGN KEY ("passage_id") REFERENCES "public"."passages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "passage_snoozes_user_id_passage_id_idx" ON "passage_snoozes" USING btree ("user_id","passage_id");--> statement-breakpoint
CREATE INDEX "passage_snoozes_passage_id_idx" ON "passage_snoozes" USING btree ("passage_id");--> statement-breakpoint
ALTER TABLE "passages" ADD CONSTRAINT "passages_days_valid" CHECK ("passages"."days" <@ array[1, 2, 3, 4, 5, 6, 7] and cardinality("passages"."days") <= 7);--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_days_valid" CHECK ("tasks"."days" <@ array[1, 2, 3, 4, 5, 6, 7] and cardinality("tasks"."days") <= 7);--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_aim_times_valid" CHECK ("tasks"."aim_times" between 1 and 31);--> statement-breakpoint
-- Tallies start without a schedule, as essays and Zotero lists do. Tasks and
-- habits keep every day.
UPDATE "tasks" SET "days" = '{}'
FROM "passages"
WHERE "passages"."id" = "tasks"."passage_id" AND "passages"."type" = 'tally';--> statement-breakpoint
-- The saved undo steps of a tally need the same days, so that undoing one
-- doesn't bring the tally back with every day.
UPDATE "passage_changes" SET "inverse" = "inverse"
	|| CASE WHEN "inverse" ? 'before'
		THEN jsonb_build_object('before', "inverse" -> 'before' || '{"days": []}'::jsonb)
		ELSE '{}'::jsonb END
	|| CASE WHEN "inverse" ? 'after'
		THEN jsonb_build_object('after', "inverse" -> 'after' || '{"days": []}'::jsonb)
		ELSE '{}'::jsonb END
FROM "passages"
WHERE "passages"."id" = "passage_changes"."passage_id" AND "passages"."type" = 'tally';
