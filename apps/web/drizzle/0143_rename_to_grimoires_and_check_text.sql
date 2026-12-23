-- The database takes the app's words: grimoire, passage and task, for quest,
-- list and list item. The build that is live while this runs reads the old
-- names, so its pages fail until the new build goes live.
ALTER TABLE "quests" RENAME TO "grimoires";--> statement-breakpoint
ALTER TABLE "quest_members" RENAME TO "grimoire_members";--> statement-breakpoint
ALTER TABLE "quest_invitations" RENAME TO "grimoire_invitations";--> statement-breakpoint
ALTER TABLE "library_pins" RENAME TO "grimoire_pins";--> statement-breakpoint
ALTER TABLE "lists" RENAME TO "passages";--> statement-breakpoint
ALTER TABLE "list_items" RENAME TO "tasks";--> statement-breakpoint
ALTER TABLE "list_changes" RENAME TO "passage_changes";--> statement-breakpoint
ALTER TABLE "zotero_lists" RENAME TO "zotero_passages";--> statement-breakpoint
ALTER TABLE "events" RENAME COLUMN "quest_id" TO "grimoire_id";--> statement-breakpoint
ALTER TABLE "events" RENAME COLUMN "earned_quest_id" TO "earned_grimoire_id";--> statement-breakpoint
ALTER TABLE "fights" RENAME COLUMN "quest_id" TO "grimoire_id";--> statement-breakpoint
ALTER TABLE "grimoire_invitations" RENAME COLUMN "quest_id" TO "grimoire_id";--> statement-breakpoint
ALTER TABLE "grimoire_members" RENAME COLUMN "quest_id" TO "grimoire_id";--> statement-breakpoint
ALTER TABLE "grimoire_pins" RENAME COLUMN "quest_id" TO "grimoire_id";--> statement-breakpoint
ALTER TABLE "grimoire_pins" RENAME COLUMN "shown_list_ids" TO "shown_passage_ids";--> statement-breakpoint
ALTER TABLE "passage_changes" RENAME COLUMN "list_id" TO "passage_id";--> statement-breakpoint
ALTER TABLE "passage_schedules" RENAME COLUMN "list_id" TO "passage_id";--> statement-breakpoint
ALTER TABLE "passages" RENAME COLUMN "quest_id" TO "grimoire_id";--> statement-breakpoint
ALTER TABLE "tasks" RENAME COLUMN "quest_id" TO "grimoire_id";--> statement-breakpoint
ALTER TABLE "tasks" RENAME COLUMN "list_id" TO "passage_id";--> statement-breakpoint
ALTER TABLE "tally_days" RENAME COLUMN "quest_id" TO "grimoire_id";--> statement-breakpoint
ALTER TABLE "tally_days" RENAME COLUMN "list_item_id" TO "task_id";--> statement-breakpoint
ALTER TABLE "zotero_passages" RENAME COLUMN "list_id" TO "passage_id";--> statement-breakpoint
ALTER TABLE "zotero_passages" RENAME COLUMN "quest_id" TO "grimoire_id";--> statement-breakpoint
ALTER TABLE "zotero_references" RENAME COLUMN "quest_id" TO "grimoire_id";--> statement-breakpoint
ALTER TABLE "zotero_references" RENAME COLUMN "list_id" TO "passage_id";--> statement-breakpoint
-- Constraints and indexes are named for their table and columns.
ALTER TABLE "essay_notes" RENAME CONSTRAINT "essay_notes_essay_id_lists_id_fk" TO "essay_notes_essay_id_passages_id_fk";--> statement-breakpoint
ALTER TABLE "essay_outline_nodes" RENAME CONSTRAINT "essay_outline_nodes_essay_id_id_key" TO "essay_outline_nodes_essay_id_id_unique";--> statement-breakpoint
ALTER TABLE "essay_outline_nodes" RENAME CONSTRAINT "essay_outline_nodes_essay_id_lists_id_fk" TO "essay_outline_nodes_essay_id_passages_id_fk";--> statement-breakpoint
ALTER TABLE "essay_word_changes" RENAME CONSTRAINT "essay_word_changes_essay_id_lists_id_fk" TO "essay_word_changes_essay_id_passages_id_fk";--> statement-breakpoint
ALTER TABLE "events" RENAME CONSTRAINT "events_earned_quest_id_quests_id_fk" TO "events_earned_grimoire_id_grimoires_id_fk";--> statement-breakpoint
ALTER TABLE "events" RENAME CONSTRAINT "events_quest_id_fkey" TO "events_grimoire_id_grimoires_id_fk";--> statement-breakpoint
ALTER TABLE "events" RENAME CONSTRAINT "events_user_id_fkey" TO "events_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "fights" RENAME CONSTRAINT "fights_quest_id_quests_id_fk" TO "fights_grimoire_id_grimoires_id_fk";--> statement-breakpoint
ALTER TABLE "grimoire_pins" RENAME CONSTRAINT "library_pins_quest_id_quests_id_fk" TO "grimoire_pins_grimoire_id_grimoires_id_fk";--> statement-breakpoint
ALTER TABLE "grimoire_pins" RENAME CONSTRAINT "library_pins_user_id_users_id_fk" TO "grimoire_pins_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "grimoire_pins" RENAME CONSTRAINT "library_pins_user_quest_unique" TO "grimoire_pins_user_id_grimoire_id_unique";--> statement-breakpoint
ALTER TABLE "passage_changes" RENAME CONSTRAINT "list_changes_list_id_lists_id_fk" TO "passage_changes_passage_id_passages_id_fk";--> statement-breakpoint
ALTER TABLE "passage_changes" RENAME CONSTRAINT "list_changes_pkey" TO "passage_changes_pkey";--> statement-breakpoint
ALTER TABLE "passage_changes" RENAME CONSTRAINT "list_changes_version_key" TO "passage_changes_passage_id_version_unique";--> statement-breakpoint
ALTER TABLE "tasks" RENAME CONSTRAINT "list_items_cadence_valid" TO "tasks_cadence_valid";--> statement-breakpoint
ALTER TABLE "tasks" RENAME CONSTRAINT "list_items_pkey" TO "tasks_pkey";--> statement-breakpoint
ALTER TABLE "tasks" RENAME CONSTRAINT "list_items_quest_id_list_id_lists_quest_id_id_fk" TO "tasks_grimoire_id_passage_id_passages_grimoire_id_id_fk";--> statement-breakpoint
ALTER TABLE "passages" RENAME CONSTRAINT "lists_essay_word_goal_valid" TO "passages_essay_word_goal_valid";--> statement-breakpoint
ALTER TABLE "passages" RENAME CONSTRAINT "lists_pkey" TO "passages_pkey";--> statement-breakpoint
ALTER TABLE "passages" RENAME CONSTRAINT "lists_quest_id_id_key" TO "passages_grimoire_id_id_unique";--> statement-breakpoint
ALTER TABLE "passages" RENAME CONSTRAINT "lists_quest_id_quests_id_fk" TO "passages_grimoire_id_grimoires_id_fk";--> statement-breakpoint
ALTER TABLE "passages" RENAME CONSTRAINT "lists_type_valid" TO "passages_type_valid";--> statement-breakpoint
ALTER TABLE "passage_schedules" RENAME CONSTRAINT "passage_schedules_list_id_lists_id_fk" TO "passage_schedules_passage_id_passages_id_fk";--> statement-breakpoint
ALTER TABLE "grimoire_invitations" RENAME CONSTRAINT "quest_invitations_invitee_id_users_id_fk" TO "grimoire_invitations_invitee_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "grimoire_invitations" RENAME CONSTRAINT "quest_invitations_inviter_id_users_id_fk" TO "grimoire_invitations_inviter_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "grimoire_invitations" RENAME CONSTRAINT "quest_invitations_link_complete" TO "grimoire_invitations_link_complete";--> statement-breakpoint
ALTER TABLE "grimoire_invitations" RENAME CONSTRAINT "quest_invitations_pkey" TO "grimoire_invitations_pkey";--> statement-breakpoint
ALTER TABLE "grimoire_invitations" RENAME CONSTRAINT "quest_invitations_quest_id_quests_id_fk" TO "grimoire_invitations_grimoire_id_grimoires_id_fk";--> statement-breakpoint
ALTER TABLE "grimoire_invitations" RENAME CONSTRAINT "quest_invitations_token_hash_unique" TO "grimoire_invitations_token_hash_unique";--> statement-breakpoint
ALTER TABLE "grimoire_members" RENAME CONSTRAINT "quest_members_quest_id_quests_id_fk" TO "grimoire_members_grimoire_id_grimoires_id_fk";--> statement-breakpoint
ALTER TABLE "grimoire_members" RENAME CONSTRAINT "quest_members_user_id_users_id_fk" TO "grimoire_members_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "grimoires" RENAME CONSTRAINT "quests_pkey" TO "grimoires_pkey";--> statement-breakpoint
ALTER TABLE "grimoires" RENAME CONSTRAINT "quests_status_valid" TO "grimoires_status_valid";--> statement-breakpoint
ALTER TABLE "grimoires" RENAME CONSTRAINT "quests_user_id_users_id_fk" TO "grimoires_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "tally_days" RENAME CONSTRAINT "tally_days_quest_id_quests_id_fk" TO "tally_days_grimoire_id_grimoires_id_fk";--> statement-breakpoint
ALTER TABLE "zotero_passages" RENAME CONSTRAINT "zotero_lists_pkey" TO "zotero_passages_pkey";--> statement-breakpoint
ALTER TABLE "zotero_passages" RENAME CONSTRAINT "zotero_lists_quest_id_list_id_lists_quest_id_id_fk" TO "zotero_passages_passage_fk";--> statement-breakpoint
ALTER TABLE "zotero_passages" RENAME CONSTRAINT "zotero_lists_unavailable_valid" TO "zotero_passages_unavailable_valid";--> statement-breakpoint
ALTER TABLE "zotero_references" RENAME CONSTRAINT "zotero_references_list_id_zotero_lists_list_id_fk" TO "zotero_references_passage_id_zotero_passages_passage_id_fk";--> statement-breakpoint
ALTER INDEX "essay_citations_node_idx" RENAME TO "essay_citations_node_id_idx";--> statement-breakpoint
ALTER INDEX "essay_notes_essay_idx" RENAME TO "essay_notes_essay_id_created_at_idx";--> statement-breakpoint
ALTER INDEX "essay_outline_siblings_idx" RENAME TO "essay_outline_nodes_essay_id_parent_id_position_idx";--> statement-breakpoint
ALTER INDEX "essay_word_changes_essay_at_idx" RENAME TO "essay_word_changes_essay_id_at_idx";--> statement-breakpoint
ALTER INDEX "essay_word_changes_user_at_idx" RENAME TO "essay_word_changes_user_id_at_idx";--> statement-breakpoint
ALTER INDEX "events_quest_id_event_source_idx" RENAME TO "events_grimoire_id_event_source_idx";--> statement-breakpoint
ALTER INDEX "fights_one_open_quest_idx" RENAME TO "fights_one_open_grimoire_idx";--> statement-breakpoint
ALTER INDEX "fights_quest_started_idx" RENAME TO "fights_grimoire_id_started_at_idx";--> statement-breakpoint
ALTER INDEX "fights_user_started_idx" RENAME TO "fights_user_id_started_at_idx";--> statement-breakpoint
ALTER INDEX "library_pins_quest_id_idx" RENAME TO "grimoire_pins_grimoire_id_idx";--> statement-breakpoint
ALTER INDEX "list_items_list_position_idx" RENAME TO "tasks_passage_id_position_idx";--> statement-breakpoint
ALTER INDEX "list_items_quest_task_number_idx" RENAME TO "tasks_grimoire_id_task_number_idx";--> statement-breakpoint
ALTER INDEX "lists_quest_name_idx" RENAME TO "passages_grimoire_id_name_idx";--> statement-breakpoint
ALTER INDEX "lists_quest_position_idx" RENAME TO "passages_grimoire_id_position_idx";--> statement-breakpoint
ALTER INDEX "passage_schedules_list_idx" RENAME TO "passage_schedules_passage_id_idx";--> statement-breakpoint
ALTER INDEX "quest_invitations_invitee_id_idx" RENAME TO "grimoire_invitations_invitee_id_idx";--> statement-breakpoint
ALTER INDEX "quest_invitations_quest_invitee_idx" RENAME TO "grimoire_invitations_grimoire_id_invitee_id_idx";--> statement-breakpoint
ALTER INDEX "quest_members_quest_user_idx" RENAME TO "grimoire_members_grimoire_id_user_id_idx";--> statement-breakpoint
ALTER INDEX "quest_members_user_id_idx" RENAME TO "grimoire_members_user_id_idx";--> statement-breakpoint
ALTER INDEX "quests_user_id_idx" RENAME TO "grimoires_user_id_idx";--> statement-breakpoint
ALTER INDEX "shared_healing_user_event_idx" RENAME TO "shared_healing_user_id_event_id_idx";--> statement-breakpoint
ALTER INDEX "tally_days_item_date_idx" RENAME TO "tally_days_task_id_local_date_idx";--> statement-breakpoint
ALTER INDEX "zotero_authorizations_user_idx" RENAME TO "zotero_authorizations_user_id_idx";--> statement-breakpoint
ALTER INDEX "zotero_references_list_item_idx" RENAME TO "zotero_references_passage_id_item_key_idx";--> statement-breakpoint
ALTER INDEX "zotero_references_list_position_idx" RENAME TO "zotero_references_passage_id_position_idx";--> statement-breakpoint
-- The database now checks short texts and two lists of values that only the
-- code checked before. The checks are a little looser than the code's. A row
-- that breaks one stops the migration, which then changes nothing.
ALTER TABLE "essay_citations" ADD CONSTRAINT "essay_citations_own_text_valid" CHECK ("essay_citations"."own_text" is null or ("essay_citations"."own_text" = btrim("essay_citations"."own_text") and char_length("essay_citations"."own_text") between 1 and 80 and "essay_citations"."own_text" !~ U&'[\000A\000D\2028\2029]'));--> statement-breakpoint
ALTER TABLE "essay_word_changes" ADD CONSTRAINT "essay_word_changes_kind_valid" CHECK ("essay_word_changes"."kind" in ('save', 'remove', 'restore'));--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_check_off_cadence_valid" CHECK ("events"."check_off_cadence" is null or "events"."check_off_cadence" in ('daily', 'weekly', 'monthly'));--> statement-breakpoint
ALTER TABLE "grimoires" ADD CONSTRAINT "grimoires_name_valid" CHECK ("grimoires"."name" = btrim("grimoires"."name") and char_length("grimoires"."name") between 1 and 80 and "grimoires"."name" !~ U&'[\0001-\001F\007F-\009F\2028\2029]');--> statement-breakpoint
ALTER TABLE "grimoires" ADD CONSTRAINT "grimoires_starting_context_valid" CHECK ("grimoires"."starting_context" is null or char_length("grimoires"."starting_context") <= 2000);--> statement-breakpoint
ALTER TABLE "passages" ADD CONSTRAINT "passages_name_valid" CHECK ("passages"."name" = btrim("passages"."name") and char_length("passages"."name") between 1 and 80 and "passages"."name" !~ U&'[\000A\000D\2028\2029]');--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_text_valid" CHECK ("tasks"."text" = btrim("tasks"."text") and char_length("tasks"."text") between 1 and 200 and "tasks"."text" !~ U&'[\000A\000D\2028\2029]');--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_name_line_breaks_valid" CHECK ("users"."name" is null or "users"."name" !~ U&'[\2028\2029]');--> statement-breakpoint
-- Deleting a grimoire looks for its tally days.
CREATE INDEX "tally_days_grimoire_id_idx" ON "tally_days" USING btree ("grimoire_id");
