CREATE TABLE "potions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"owner_id" uuid,
	"kind" text NOT NULL,
	"price" integer NOT NULL,
	"bought_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"used_on" uuid,
	"restored" integer DEFAULT 0 NOT NULL,
	"skirmish_id" uuid
);
--> statement-breakpoint
CREATE TABLE "skirmish_fighters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"skirmish_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"nickname" text NOT NULL,
	"joined_at" timestamp with time zone NOT NULL,
	"left_at" timestamp with time zone,
	"is_removed" boolean DEFAULT false NOT NULL,
	CONSTRAINT "skirmish_fighters_nickname_valid" CHECK ("skirmish_fighters"."nickname" = btrim("skirmish_fighters"."nickname") and char_length("skirmish_fighters"."nickname") between 1 and 24 and "skirmish_fighters"."nickname" !~ U&'[\000A\000D\2028\2029]')
);
--> statement-breakpoint
CREATE TABLE "skirmishes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"host_id" uuid,
	"monster" text NOT NULL,
	"work_minutes" integer NOT NULL,
	"break_minutes" integer NOT NULL,
	"is_open" boolean DEFAULT true NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"outcome" text,
	CONSTRAINT "skirmishes_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "gold" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "skirmish_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "skirmish_pins" jsonb;--> statement-breakpoint
ALTER TABLE "potions" ADD CONSTRAINT "potions_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "potions" ADD CONSTRAINT "potions_used_on_users_id_fk" FOREIGN KEY ("used_on") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "potions" ADD CONSTRAINT "potions_skirmish_id_skirmishes_id_fk" FOREIGN KEY ("skirmish_id") REFERENCES "public"."skirmishes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skirmish_fighters" ADD CONSTRAINT "skirmish_fighters_skirmish_id_skirmishes_id_fk" FOREIGN KEY ("skirmish_id") REFERENCES "public"."skirmishes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skirmish_fighters" ADD CONSTRAINT "skirmish_fighters_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skirmishes" ADD CONSTRAINT "skirmishes_host_id_users_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "potions_owner_id_idx" ON "potions" USING btree ("owner_id");--> statement-breakpoint
CREATE INDEX "potions_used_on_idx" ON "potions" USING btree ("used_on");--> statement-breakpoint
CREATE INDEX "potions_skirmish_id_idx" ON "potions" USING btree ("skirmish_id");--> statement-breakpoint
CREATE INDEX "skirmish_fighters_user_id_joined_at_idx" ON "skirmish_fighters" USING btree ("user_id","joined_at");--> statement-breakpoint
CREATE UNIQUE INDEX "skirmish_fighters_one_open_stay_idx" ON "skirmish_fighters" USING btree ("skirmish_id","user_id") WHERE "skirmish_fighters"."left_at" is null;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_skirmish_id_skirmishes_id_fk" FOREIGN KEY ("skirmish_id") REFERENCES "public"."skirmishes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "events_skirmish_id_idx" ON "events" USING btree ("skirmish_id") WHERE "events"."skirmish_id" is not null;--> statement-breakpoint
-- Recurring check-offs healed whoever made them, which nothing recorded.
INSERT INTO "shared_healing" ("user_id", "event_id")
SELECT "user_id", "id" FROM "events"
WHERE "event" = 'checking-off' AND "check_off_cadence" IS NOT NULL
ON CONFLICT DO NOTHING;
