-- Deletes the tables of features that the site no longer has, with everything
-- in them. No live build uses them: the code left in 2026-11. Nothing cascades,
-- so the migration changes nothing if another table still refers to one.
DROP TABLE IF EXISTS "activity_message_results";--> statement-breakpoint
DROP TABLE IF EXISTS "spell_message_results";--> statement-breakpoint
DROP TABLE IF EXISTS "reply_runs";--> statement-breakpoint
DROP TABLE IF EXISTS "quest_status_approvals";--> statement-breakpoint
DROP TABLE IF EXISTS "milestones";--> statement-breakpoint
DROP TABLE IF EXISTS "activity_sessions";--> statement-breakpoint
DROP TABLE IF EXISTS "tasks_versions";--> statement-breakpoint
DROP TABLE IF EXISTS "dailies_days";--> statement-breakpoint
DROP TABLE IF EXISTS "messages";--> statement-breakpoint
DROP TABLE IF EXISTS "chats";--> statement-breakpoint
DROP TABLE IF EXISTS "own_prompts";--> statement-breakpoint
DROP TABLE IF EXISTS "quest_ideas";--> statement-breakpoint
DROP TABLE IF EXISTS "quest_notes";--> statement-breakpoint
DROP TABLE IF EXISTS "ability_points";--> statement-breakpoint
DROP TABLE IF EXISTS "active_invitations";--> statement-breakpoint
DROP TABLE IF EXISTS "invitations";
