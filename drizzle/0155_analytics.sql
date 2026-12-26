CREATE TABLE "error_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid,
	"grimoire_id" uuid,
	"page_load_id" uuid,
	"route" text,
	"digest" text,
	"release" text,
	"browser" text,
	"device" text,
	"count" integer DEFAULT 1 NOT NULL,
	"stack" text,
	"details" jsonb,
	"breadcrumbs" jsonb
);
--> statement-breakpoint
CREATE TABLE "error_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"fingerprint" text NOT NULL,
	"source" text NOT NULL,
	"name" text NOT NULL,
	"operation" text,
	"message" text NOT NULL,
	"first_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "error_groups_fingerprint_unique" UNIQUE("fingerprint")
);
--> statement-breakpoint
CREATE TABLE "action_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid NOT NULL,
	"grimoire_id" uuid,
	"passage_id" uuid,
	"source" text NOT NULL,
	"action" text NOT NULL,
	"outcome" text NOT NULL,
	"reason" text,
	"count" integer DEFAULT 1 NOT NULL,
	"duration_ms" integer,
	"release" text,
	"combine_key" text,
	"fight_id" uuid,
	"monster" text,
	"monster_health" double precision,
	"player_health" double precision,
	"fight_state" text,
	"fight_ended_at" timestamp with time zone,
	CONSTRAINT "action_events_combine_key_unique" UNIQUE("combine_key")
);
--> statement-breakpoint
CREATE TABLE "page_speeds" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"page_load_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"route" text NOT NULL,
	"device" text NOT NULL,
	"release" text,
	"metric" text NOT NULL,
	"value" double precision NOT NULL,
	CONSTRAINT "page_speeds_user_id_page_load_id_metric_unique" UNIQUE("user_id","page_load_id","metric")
);
--> statement-breakpoint
CREATE TABLE "page_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"page_load_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"grimoire_id" uuid,
	"route" text NOT NULL,
	"device" text NOT NULL,
	"release" text,
	"fight_id" uuid,
	"monster" text,
	"monster_health" double precision,
	"player_health" double precision,
	"fight_state" text,
	"fight_ended_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "usage_totals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"period" text NOT NULL,
	"starts_on" date NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"outcome" text NOT NULL,
	"count" integer NOT NULL,
	"accounts" integer NOT NULL,
	CONSTRAINT "usage_totals_period_starts_on_kind_name_outcome_unique" UNIQUE("period","starts_on","kind","name","outcome")
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "is_test_account" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "is_analytics_on" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "error_events" ADD CONSTRAINT "error_events_group_id_error_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."error_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_events" ADD CONSTRAINT "error_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "error_events" ADD CONSTRAINT "error_events_grimoire_id_grimoires_id_fk" FOREIGN KEY ("grimoire_id") REFERENCES "public"."grimoires"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_events" ADD CONSTRAINT "action_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_events" ADD CONSTRAINT "action_events_grimoire_id_grimoires_id_fk" FOREIGN KEY ("grimoire_id") REFERENCES "public"."grimoires"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_events" ADD CONSTRAINT "action_events_passage_id_passages_id_fk" FOREIGN KEY ("passage_id") REFERENCES "public"."passages"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "action_events" ADD CONSTRAINT "action_events_fight_id_fights_id_fk" FOREIGN KEY ("fight_id") REFERENCES "public"."fights"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_speeds" ADD CONSTRAINT "page_speeds_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_views" ADD CONSTRAINT "page_views_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_views" ADD CONSTRAINT "page_views_grimoire_id_grimoires_id_fk" FOREIGN KEY ("grimoire_id") REFERENCES "public"."grimoires"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_views" ADD CONSTRAINT "page_views_fight_id_fights_id_fk" FOREIGN KEY ("fight_id") REFERENCES "public"."fights"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "error_events_at_idx" ON "error_events" USING btree ("at");--> statement-breakpoint
CREATE INDEX "error_events_user_id_at_idx" ON "error_events" USING btree ("user_id","at");--> statement-breakpoint
CREATE INDEX "error_events_group_id_at_idx" ON "error_events" USING btree ("group_id","at");--> statement-breakpoint
CREATE INDEX "error_events_grimoire_id_idx" ON "error_events" USING btree ("grimoire_id");--> statement-breakpoint
CREATE INDEX "error_groups_first_seen_at_idx" ON "error_groups" USING btree ("first_seen_at");--> statement-breakpoint
CREATE INDEX "error_groups_last_seen_at_idx" ON "error_groups" USING btree ("last_seen_at");--> statement-breakpoint
CREATE INDEX "action_events_at_idx" ON "action_events" USING btree ("at");--> statement-breakpoint
CREATE INDEX "action_events_user_id_at_idx" ON "action_events" USING btree ("user_id","at");--> statement-breakpoint
CREATE INDEX "action_events_grimoire_id_idx" ON "action_events" USING btree ("grimoire_id");--> statement-breakpoint
CREATE INDEX "action_events_passage_id_idx" ON "action_events" USING btree ("passage_id");--> statement-breakpoint
CREATE INDEX "action_events_fight_id_idx" ON "action_events" USING btree ("fight_id");--> statement-breakpoint
CREATE INDEX "page_speeds_at_idx" ON "page_speeds" USING btree ("at");--> statement-breakpoint
CREATE INDEX "page_speeds_user_id_at_idx" ON "page_speeds" USING btree ("user_id","at");--> statement-breakpoint
CREATE INDEX "page_views_at_idx" ON "page_views" USING btree ("at");--> statement-breakpoint
CREATE INDEX "page_views_user_id_at_idx" ON "page_views" USING btree ("user_id","at");--> statement-breakpoint
CREATE INDEX "page_views_grimoire_id_idx" ON "page_views" USING btree ("grimoire_id");--> statement-breakpoint
CREATE INDEX "page_views_fight_id_idx" ON "page_views" USING btree ("fight_id");