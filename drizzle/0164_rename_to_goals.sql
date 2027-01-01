-- The database takes the app's word: goal, for grimoire. The build that is live
-- while this runs reads the old names, so its pages fail until the new build
-- goes live.
ALTER TABLE "grimoire_invitations" RENAME TO "goal_invitations";--> statement-breakpoint
ALTER TABLE "grimoire_members" RENAME TO "goal_members";--> statement-breakpoint
ALTER TABLE "grimoire_pins" RENAME TO "goal_pins";--> statement-breakpoint
ALTER TABLE "grimoire_status_changes" RENAME TO "goal_status_changes";--> statement-breakpoint
ALTER TABLE "grimoires" RENAME TO "goals";--> statement-breakpoint
ALTER TABLE "events" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "events" RENAME COLUMN "earned_grimoire_id" TO "earned_goal_id";--> statement-breakpoint
ALTER TABLE "goal_invitations" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "goal_members" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "goal_pins" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "goal_status_changes" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "passages" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "tasks" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "tally_days" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "error_events" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "action_events" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "page_views" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "zotero_passages" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
ALTER TABLE "zotero_references" RENAME COLUMN "grimoire_id" TO "goal_id";--> statement-breakpoint
-- Constraints and indexes are named for their table and columns.
ALTER TABLE "events" RENAME CONSTRAINT "events_grimoire_id_grimoires_id_fk" TO "events_goal_id_goals_id_fk";--> statement-breakpoint
ALTER TABLE "events" RENAME CONSTRAINT "events_earned_grimoire_id_grimoires_id_fk" TO "events_earned_goal_id_goals_id_fk";--> statement-breakpoint
ALTER INDEX "events_grimoire_id_event_source_idx" RENAME TO "events_goal_id_event_source_idx";--> statement-breakpoint
ALTER TABLE "goal_invitations" RENAME CONSTRAINT "grimoire_invitations_grimoire_id_grimoires_id_fk" TO "goal_invitations_goal_id_goals_id_fk";--> statement-breakpoint
ALTER TABLE "goal_invitations" RENAME CONSTRAINT "grimoire_invitations_invitee_id_users_id_fk" TO "goal_invitations_invitee_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "goal_invitations" RENAME CONSTRAINT "grimoire_invitations_inviter_id_users_id_fk" TO "goal_invitations_inviter_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "goal_invitations" RENAME CONSTRAINT "grimoire_invitations_token_hash_unique" TO "goal_invitations_token_hash_unique";--> statement-breakpoint
ALTER TABLE "goal_invitations" RENAME CONSTRAINT "grimoire_invitations_link_complete" TO "goal_invitations_link_complete";--> statement-breakpoint
ALTER TABLE "goal_invitations" RENAME CONSTRAINT "grimoire_invitations_pkey" TO "goal_invitations_pkey";--> statement-breakpoint
ALTER INDEX "grimoire_invitations_grimoire_id_invitee_id_idx" RENAME TO "goal_invitations_goal_id_invitee_id_idx";--> statement-breakpoint
ALTER INDEX "grimoire_invitations_invitee_id_idx" RENAME TO "goal_invitations_invitee_id_idx";--> statement-breakpoint
ALTER TABLE "goal_members" RENAME CONSTRAINT "grimoire_members_grimoire_id_grimoires_id_fk" TO "goal_members_goal_id_goals_id_fk";--> statement-breakpoint
ALTER TABLE "goal_members" RENAME CONSTRAINT "grimoire_members_user_id_users_id_fk" TO "goal_members_user_id_users_id_fk";--> statement-breakpoint
ALTER INDEX "grimoire_members_grimoire_id_user_id_idx" RENAME TO "goal_members_goal_id_user_id_idx";--> statement-breakpoint
ALTER INDEX "grimoire_members_user_id_idx" RENAME TO "goal_members_user_id_idx";--> statement-breakpoint
ALTER TABLE "goal_pins" RENAME CONSTRAINT "grimoire_pins_user_id_users_id_fk" TO "goal_pins_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "goal_pins" RENAME CONSTRAINT "grimoire_pins_grimoire_id_grimoires_id_fk" TO "goal_pins_goal_id_goals_id_fk";--> statement-breakpoint
ALTER TABLE "goal_pins" RENAME CONSTRAINT "grimoire_pins_user_id_grimoire_id_unique" TO "goal_pins_user_id_goal_id_unique";--> statement-breakpoint
ALTER INDEX "grimoire_pins_grimoire_id_idx" RENAME TO "goal_pins_goal_id_idx";--> statement-breakpoint
ALTER TABLE "goal_status_changes" RENAME CONSTRAINT "grimoire_status_changes_grimoire_id_grimoires_id_fk" TO "goal_status_changes_goal_id_goals_id_fk";--> statement-breakpoint
ALTER TABLE "goal_status_changes" RENAME CONSTRAINT "grimoire_status_changes_status_valid" TO "goal_status_changes_status_valid";--> statement-breakpoint
ALTER TABLE "goal_status_changes" RENAME CONSTRAINT "grimoire_status_changes_pkey" TO "goal_status_changes_pkey";--> statement-breakpoint
ALTER INDEX "grimoire_status_changes_grimoire_id_changed_at_idx" RENAME TO "goal_status_changes_goal_id_changed_at_idx";--> statement-breakpoint
ALTER TABLE "goals" RENAME CONSTRAINT "grimoires_user_id_users_id_fk" TO "goals_user_id_users_id_fk";--> statement-breakpoint
ALTER TABLE "goals" RENAME CONSTRAINT "grimoires_name_valid" TO "goals_name_valid";--> statement-breakpoint
ALTER TABLE "goals" RENAME CONSTRAINT "grimoires_starting_context_valid" TO "goals_starting_context_valid";--> statement-breakpoint
ALTER TABLE "goals" RENAME CONSTRAINT "grimoires_status_valid" TO "goals_status_valid";--> statement-breakpoint
ALTER TABLE "goals" RENAME CONSTRAINT "grimoires_pkey" TO "goals_pkey";--> statement-breakpoint
ALTER INDEX "grimoires_user_id_idx" RENAME TO "goals_user_id_idx";--> statement-breakpoint
ALTER TABLE "passages" RENAME CONSTRAINT "passages_grimoire_id_grimoires_id_fk" TO "passages_goal_id_goals_id_fk";--> statement-breakpoint
ALTER TABLE "passages" RENAME CONSTRAINT "passages_grimoire_id_id_unique" TO "passages_goal_id_id_unique";--> statement-breakpoint
ALTER INDEX "passages_grimoire_id_position_idx" RENAME TO "passages_goal_id_position_idx";--> statement-breakpoint
ALTER INDEX "passages_grimoire_id_name_idx" RENAME TO "passages_goal_id_name_idx";--> statement-breakpoint
ALTER TABLE "tasks" RENAME CONSTRAINT "tasks_grimoire_id_passage_id_passages_grimoire_id_id_fk" TO "tasks_goal_id_passage_id_passages_goal_id_id_fk";--> statement-breakpoint
ALTER INDEX "tasks_grimoire_id_task_number_idx" RENAME TO "tasks_goal_id_task_number_idx";--> statement-breakpoint
ALTER TABLE "tally_days" RENAME CONSTRAINT "tally_days_grimoire_id_grimoires_id_fk" TO "tally_days_goal_id_goals_id_fk";--> statement-breakpoint
ALTER INDEX "tally_days_grimoire_id_idx" RENAME TO "tally_days_goal_id_idx";--> statement-breakpoint
ALTER TABLE "error_events" RENAME CONSTRAINT "error_events_grimoire_id_grimoires_id_fk" TO "error_events_goal_id_goals_id_fk";--> statement-breakpoint
ALTER INDEX "error_events_grimoire_id_idx" RENAME TO "error_events_goal_id_idx";--> statement-breakpoint
ALTER TABLE "action_events" RENAME CONSTRAINT "action_events_grimoire_id_grimoires_id_fk" TO "action_events_goal_id_goals_id_fk";--> statement-breakpoint
ALTER INDEX "action_events_grimoire_id_idx" RENAME TO "action_events_goal_id_idx";--> statement-breakpoint
ALTER TABLE "page_views" RENAME CONSTRAINT "page_views_grimoire_id_grimoires_id_fk" TO "page_views_goal_id_goals_id_fk";--> statement-breakpoint
ALTER INDEX "page_views_grimoire_id_idx" RENAME TO "page_views_goal_id_idx";--> statement-breakpoint
-- Undo data and usage data store some of the old names as text. In undo data, a
-- quotation mark that someone typed has a backslash before it, so only keys match.
UPDATE "passage_changes" SET "inverse" = replace(replace("inverse"::text, '"grimoireId":', '"goalId":'), '"earnedGrimoireId":', '"earnedGoalId":')::jsonb
WHERE "inverse"::text LIKE '%rimoireId":%';--> statement-breakpoint
UPDATE "rate_limits" SET "key" = 'goal' || substr("key", 9) WHERE "key" LIKE 'grimoire-invitation%';--> statement-breakpoint
UPDATE "action_events" SET "action" = 'goal' || substr("action", 9) WHERE "action" LIKE 'grimoire.%';--> statement-breakpoint
UPDATE "page_views" SET "route" = replace(replace("route", '/grimoires', '/goals'), '[grimoireId]', '[goalId]') WHERE "route" LIKE '/grimoires%';--> statement-breakpoint
UPDATE "page_speeds" SET "route" = replace(replace("route", '/grimoires', '/goals'), '[grimoireId]', '[goalId]') WHERE "route" LIKE '/grimoires%';--> statement-breakpoint
UPDATE "error_events" SET "route" = replace(replace("route", '/grimoires', '/goals'), '[grimoireId]', '[goalId]') WHERE "route" LIKE '/grimoires%';--> statement-breakpoint
UPDATE "usage_totals" SET "name" = replace(replace(replace("name", '/grimoires', '/goals'), '[grimoireId]', '[goalId]'), 'grimoire.', 'goal.') WHERE "name" LIKE '/grimoires%' OR "name" LIKE 'grimoire.%';
