CREATE TABLE "feedback" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"user_id" uuid,
	"text" text NOT NULL,
	CONSTRAINT "feedback_text_valid" CHECK (char_length("feedback"."text") between 1 and 4000)
);
--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "feedback_user_id_sent_at_idx" ON "feedback" USING btree ("user_id","sent_at");--> statement-breakpoint
UPDATE "oauth_clients"
SET "scopes" = "scopes" || ARRAY['feedback:read', 'feedback:read-all']
WHERE "client_id" = 'drudgery-cli';
