-- The site no longer uses the objects below, but the build that is live while
-- this runs still names most of them, so they stay. A later release must drop:
--   the table passage_schedules
--   users.session_epoch and users.role
--   passages.check_off and passages.uncheck
--   fights.started_by, grimoire_id, deadline, fled_by and closed_by
--   zotero_references.search_text

-- The new build makes references without a search text.
ALTER TABLE "zotero_references" ALTER COLUMN "search_text" DROP NOT NULL;--> statement-breakpoint
-- Every fight belongs to a user: 0128 deleted the fights of grimoires.
ALTER TABLE "fights" DROP CONSTRAINT "fights_one_scope";--> statement-breakpoint
DROP INDEX "fights_grimoire_id_started_at_idx";--> statement-breakpoint
DROP INDEX "fights_one_open_grimoire_idx";--> statement-breakpoint
DROP INDEX "fights_one_open_home_idx";--> statement-breakpoint
ALTER TABLE "fights" ALTER COLUMN "user_id" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "fights_one_open_home_idx" ON "fights" USING btree ("user_id") WHERE "fights"."closed_at" is null;--> statement-breakpoint
-- A name may hold a brace now. The other rules for names, and the rule for an
-- outline node's text, stay as they were.
ALTER TABLE "users" DROP CONSTRAINT "users_name_normalized";--> statement-breakpoint
ALTER TABLE "users" DROP CONSTRAINT "users_name_line_breaks_valid";--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_name_valid" CHECK ("users"."name" is null or ("users"."name" = btrim("users"."name") and char_length("users"."name") between 1 and 60 and "users"."name" !~ U&'[\000A\000D\2028\2029]'));--> statement-breakpoint
ALTER TABLE "essay_outline_nodes" DROP CONSTRAINT "essay_outline_content_valid";--> statement-breakpoint
ALTER TABLE "essay_outline_nodes" ADD CONSTRAINT "essay_outline_content_valid" CHECK (("essay_outline_nodes"."kind" = 'topic' and "essay_outline_nodes"."name" is not null
        and "essay_outline_nodes"."name" = btrim("essay_outline_nodes"."name") and char_length("essay_outline_nodes"."name") between 1 and 80 and "essay_outline_nodes"."name" !~ U&'[\000A\000D\2028\2029]'
        and "essay_outline_nodes"."content" is null)
        or ("essay_outline_nodes"."kind" = 'paragraph' and "essay_outline_nodes"."name" is null
        and "essay_outline_nodes"."content" is not null and char_length("essay_outline_nodes"."content") between 1 and 10000));--> statement-breakpoint
-- No statement defers this check any more (0113 allowed it).
ALTER TABLE "tasks" ALTER CONSTRAINT "tasks_grimoire_id_passage_id_passages_grimoire_id_id_fk" NOT DEFERRABLE;--> statement-breakpoint
-- The new code can't read the old words in these records, and no page offers their Undo.
UPDATE "passage_changes" SET "inverse" = NULL WHERE "inverse" IS NOT NULL;--> statement-breakpoint
-- The tables whose triggers called these functions are gone.
DROP FUNCTION IF EXISTS "collect_construct_asset"();--> statement-breakpoint
DROP FUNCTION IF EXISTS "guard_marketplace_currency"();--> statement-breakpoint
DROP FUNCTION IF EXISTS "rite_snapshot_first_message"();
