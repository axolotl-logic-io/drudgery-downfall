-- The database now checks short texts and two lists of values that only the
-- code checked before. The checks are a little looser than the code's, so the
-- build that is live while this runs keeps working. A row that breaks a check
-- stops the migration, which then changes nothing.
ALTER TABLE "essay_citations" ADD CONSTRAINT "essay_citations_own_text_valid" CHECK ("essay_citations"."own_text" is null or ("essay_citations"."own_text" = btrim("essay_citations"."own_text") and char_length("essay_citations"."own_text") between 1 and 80 and "essay_citations"."own_text" !~ U&'[\000A\000D\2028\2029]'));--> statement-breakpoint
ALTER TABLE "essay_word_changes" ADD CONSTRAINT "essay_word_changes_kind_valid" CHECK ("essay_word_changes"."kind" in ('save', 'remove', 'restore'));--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_check_off_cadence_valid" CHECK ("events"."check_off_cadence" is null or "events"."check_off_cadence" in ('daily', 'weekly', 'monthly'));--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_name_valid" CHECK ("quests"."name" = btrim("quests"."name") and char_length("quests"."name") between 1 and 80 and "quests"."name" !~ U&'[\0001-\001F\007F-\009F\2028\2029]');--> statement-breakpoint
ALTER TABLE "quests" ADD CONSTRAINT "quests_starting_context_valid" CHECK ("quests"."starting_context" is null or char_length("quests"."starting_context") <= 2000);--> statement-breakpoint
ALTER TABLE "lists" ADD CONSTRAINT "lists_name_valid" CHECK ("lists"."name" = btrim("lists"."name") and char_length("lists"."name") between 1 and 80 and "lists"."name" !~ U&'[\000A\000D\2028\2029]');--> statement-breakpoint
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_text_valid" CHECK ("list_items"."text" = btrim("list_items"."text") and char_length("list_items"."text") between 1 and 200 and "list_items"."text" !~ U&'[\000A\000D\2028\2029]');--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_name_line_breaks_valid" CHECK ("users"."name" is null or "users"."name" !~ U&'[\2028\2029]');--> statement-breakpoint
-- Each index and unique constraint is named for its table and columns.
-- fights_one_open_home_idx keeps its name, because both builds look for it.
ALTER INDEX "essay_citations_node_idx" RENAME TO "essay_citations_node_id_idx";--> statement-breakpoint
ALTER INDEX "essay_notes_essay_idx" RENAME TO "essay_notes_essay_id_created_at_idx";--> statement-breakpoint
ALTER INDEX "essay_outline_siblings_idx" RENAME TO "essay_outline_nodes_essay_id_parent_id_position_idx";--> statement-breakpoint
ALTER INDEX "essay_word_changes_essay_at_idx" RENAME TO "essay_word_changes_essay_id_at_idx";--> statement-breakpoint
ALTER INDEX "essay_word_changes_user_at_idx" RENAME TO "essay_word_changes_user_id_at_idx";--> statement-breakpoint
ALTER INDEX "fights_user_started_idx" RENAME TO "fights_user_id_started_at_idx";--> statement-breakpoint
ALTER INDEX "fights_quest_started_idx" RENAME TO "fights_quest_id_started_at_idx";--> statement-breakpoint
ALTER INDEX "list_items_list_position_idx" RENAME TO "list_items_list_id_position_idx";--> statement-breakpoint
ALTER INDEX "list_items_quest_task_number_idx" RENAME TO "list_items_quest_id_task_number_idx";--> statement-breakpoint
ALTER INDEX "lists_quest_position_idx" RENAME TO "lists_quest_id_position_idx";--> statement-breakpoint
ALTER INDEX "lists_quest_name_idx" RENAME TO "lists_quest_id_name_idx";--> statement-breakpoint
ALTER INDEX "passage_schedules_list_idx" RENAME TO "passage_schedules_list_id_idx";--> statement-breakpoint
ALTER INDEX "quest_invitations_quest_invitee_idx" RENAME TO "quest_invitations_quest_id_invitee_id_idx";--> statement-breakpoint
ALTER INDEX "quest_members_quest_user_idx" RENAME TO "quest_members_quest_id_user_id_idx";--> statement-breakpoint
ALTER INDEX "shared_healing_user_event_idx" RENAME TO "shared_healing_user_id_event_id_idx";--> statement-breakpoint
ALTER INDEX "tally_days_item_date_idx" RENAME TO "tally_days_list_item_id_local_date_idx";--> statement-breakpoint
ALTER INDEX "zotero_authorizations_user_idx" RENAME TO "zotero_authorizations_user_id_idx";--> statement-breakpoint
ALTER INDEX "zotero_references_list_item_idx" RENAME TO "zotero_references_list_id_item_key_idx";--> statement-breakpoint
ALTER INDEX "zotero_references_list_position_idx" RENAME TO "zotero_references_list_id_position_idx";--> statement-breakpoint
ALTER TABLE "essay_outline_nodes" RENAME CONSTRAINT "essay_outline_nodes_essay_id_id_key" TO "essay_outline_nodes_essay_id_id_unique";--> statement-breakpoint
ALTER TABLE "library_pins" RENAME CONSTRAINT "library_pins_user_quest_unique" TO "library_pins_user_id_quest_id_unique";--> statement-breakpoint
ALTER TABLE "list_changes" RENAME CONSTRAINT "list_changes_version_key" TO "list_changes_list_id_version_unique";--> statement-breakpoint
ALTER TABLE "lists" RENAME CONSTRAINT "lists_quest_id_id_key" TO "lists_quest_id_id_unique";--> statement-breakpoint
-- Deleting a grimoire looks for its tally days.
CREATE INDEX "tally_days_quest_id_idx" ON "tally_days" USING btree ("quest_id");
