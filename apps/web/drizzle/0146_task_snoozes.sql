CREATE TABLE "task_snoozes" (
	"user_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	"snoozed_on" date NOT NULL
);
--> statement-breakpoint
ALTER TABLE "task_snoozes" ADD CONSTRAINT "task_snoozes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_snoozes" ADD CONSTRAINT "task_snoozes_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "task_snoozes_user_id_task_id_idx" ON "task_snoozes" USING btree ("user_id","task_id");--> statement-breakpoint
CREATE INDEX "task_snoozes_task_id_idx" ON "task_snoozes" USING btree ("task_id");