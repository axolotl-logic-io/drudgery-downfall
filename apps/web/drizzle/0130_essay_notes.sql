CREATE TABLE "essay_notes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"essay_id" uuid NOT NULL,
	"text" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "essay_notes_text_valid" CHECK (char_length("essay_notes"."text") between 1 and 4000)
);
--> statement-breakpoint
ALTER TABLE "essay_notes" ADD CONSTRAINT "essay_notes_essay_id_lists_id_fk" FOREIGN KEY ("essay_id") REFERENCES "public"."lists"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "essay_notes_essay_idx" ON "essay_notes" USING btree ("essay_id","created_at");