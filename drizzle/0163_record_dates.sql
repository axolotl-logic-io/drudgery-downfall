CREATE TABLE "grimoire_status_changes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"grimoire_id" uuid NOT NULL,
	"status" text NOT NULL,
	"changed_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "grimoire_status_changes_status_valid" CHECK ("grimoire_status_changes"."status" in ('active', 'deleted'))
);
--> statement-breakpoint
ALTER TABLE "zotero_references" ADD COLUMN "checked_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "grimoire_status_changes" ADD CONSTRAINT "grimoire_status_changes_grimoire_id_grimoires_id_fk" FOREIGN KEY ("grimoire_id") REFERENCES "public"."grimoires"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "grimoire_status_changes_grimoire_id_changed_at_idx" ON "grimoire_status_changes" USING btree ("grimoire_id","changed_at");