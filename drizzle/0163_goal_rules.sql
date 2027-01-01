CREATE TABLE "goal_postponements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"goal_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"started_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "goal_postponements_ends_after_start" CHECK ("goal_postponements"."ended_at" is null or "goal_postponements"."ended_at" >= "goal_postponements"."started_at")
);
--> statement-breakpoint
ALTER TABLE "goal_status_changes" DROP CONSTRAINT "goal_status_changes_status_valid";--> statement-breakpoint
ALTER TABLE "goals" DROP CONSTRAINT "goals_status_valid";--> statement-breakpoint
ALTER TABLE "goal_postponements" ADD CONSTRAINT "goal_postponements_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "goal_postponements" ADD CONSTRAINT "goal_postponements_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "goal_postponements_open_idx" ON "goal_postponements" USING btree ("goal_id","user_id") WHERE "goal_postponements"."ended_at" is null;--> statement-breakpoint
CREATE INDEX "goal_postponements_user_id_goal_id_idx" ON "goal_postponements" USING btree ("user_id","goal_id");--> statement-breakpoint
ALTER TABLE "goal_status_changes" ADD CONSTRAINT "goal_status_changes_status_valid" CHECK ("goal_status_changes"."status" in ('active', 'completed', 'deleted'));--> statement-breakpoint
ALTER TABLE "goals" ADD CONSTRAINT "goals_status_valid" CHECK ("goals"."status" in ('active', 'completed', 'deleted'));--> statement-breakpoint
-- A goal's name and why are now saved together, under one action.
UPDATE "action_events" SET "action" = 'goal.change' WHERE "action" = 'goal.rename';--> statement-breakpoint
UPDATE "usage_totals" SET "name" = 'goal.change' WHERE "name" = 'goal.rename';
