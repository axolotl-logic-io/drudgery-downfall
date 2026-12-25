-- A task repeats exactly when it has recurring_since. A split left it out, and a
-- task that became a tally kept it. The readers already take created_at for a
-- repeating task without it, so nothing on the site changes.
--
-- The build that is live while this runs can still save both, so no check ties
-- the columns yet. A later release must run these updates again, set the
-- passage_changes.inverse of such tasks to null, because their Undo would save
-- the old state, and then add the check.
UPDATE "tasks" SET "recurring_since" = "created_at" WHERE "recurring" AND "recurring_since" IS NULL;--> statement-breakpoint
UPDATE "tasks" SET "recurring_since" = NULL WHERE NOT "recurring" AND "recurring_since" IS NOT NULL;
