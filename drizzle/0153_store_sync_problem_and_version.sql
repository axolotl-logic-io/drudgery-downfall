-- The site no longer uses the column below, but the build that is live while
-- this runs still reads and writes it, so it stays. A later release must drop:
--   zotero_passages.last_sync

ALTER TABLE "zotero_passages" ADD COLUMN "last_sync_problem" text;--> statement-breakpoint
ALTER TABLE "zotero_passages" ADD COLUMN "items_version" text;--> statement-breakpoint
-- An already-syncing or not-configured sync saved no result, so only these
-- words are problems.
UPDATE "zotero_passages" SET "last_sync_problem" = "last_sync"->>'problem' WHERE "last_sync"->>'problem' in ('access-ended', 'collection-missing', 'other-account', 'zotero-unavailable', 'zotero-busy', 'site-fault');--> statement-breakpoint
ALTER TABLE "zotero_passages" ADD CONSTRAINT "zotero_passages_last_sync_problem_valid" CHECK ("zotero_passages"."last_sync_problem" in ('access-ended', 'collection-missing', 'other-account', 'zotero-unavailable', 'zotero-busy', 'site-fault'));--> statement-breakpoint
-- The new build makes passages without a last_sync, and the live one can't read
-- a passage that has none.
ALTER TABLE "zotero_passages" ALTER COLUMN "last_sync" SET DEFAULT '{"kind":"synced","at":"2026-12-24T00:00:00Z"}'::jsonb;
