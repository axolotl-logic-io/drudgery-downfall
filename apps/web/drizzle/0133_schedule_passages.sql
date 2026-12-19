ALTER TABLE "lists" DROP CONSTRAINT "lists_type_valid";--> statement-breakpoint
ALTER TABLE "list_items" ADD COLUMN "activity" jsonb;--> statement-breakpoint
ALTER TABLE "lists" ADD CONSTRAINT "lists_type_valid" CHECK ("lists"."type" in ('plain', 'task', 'quick-note', 'tally', 'date', 'schedule', 'zotero-collection', 'essay'));