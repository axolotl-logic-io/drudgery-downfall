CREATE TABLE "activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"start" date NOT NULL,
	"end" date NOT NULL,
	"days" integer[] NOT NULL,
	"color" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activities_name_valid" CHECK (char_length(btrim("activities"."name")) between 1 and 80),
	CONSTRAINT "activities_date_range_valid" CHECK ("activities"."start" <= "activities"."end"),
	CONSTRAINT "activities_days_valid" CHECK (cardinality("activities"."days") > 0 and "activities"."days" <@ ARRAY[0,1,2,3,4,5,6]),
	CONSTRAINT "activities_color_valid" CHECK ("activities"."color" in (0, 1, 2))
);
--> statement-breakpoint
CREATE TABLE "activity_passages" (
	"activity_id" uuid NOT NULL,
	"passage_id" uuid NOT NULL,
	CONSTRAINT "activity_passages_link_key" UNIQUE("activity_id","passage_id")
);
--> statement-breakpoint
CREATE TABLE "activity_tasks" (
	"activity_id" uuid NOT NULL,
	"task_id" uuid NOT NULL,
	CONSTRAINT "activity_tasks_link_key" UNIQUE("activity_id","task_id")
);
--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_passages" ADD CONSTRAINT "activity_passages_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_passages" ADD CONSTRAINT "activity_passages_passage_id_lists_id_fk" FOREIGN KEY ("passage_id") REFERENCES "public"."lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_tasks" ADD CONSTRAINT "activity_tasks_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activity_tasks" ADD CONSTRAINT "activity_tasks_task_id_list_items_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."list_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activities_user_created_idx" ON "activities" USING btree ("user_id","created_at","id");