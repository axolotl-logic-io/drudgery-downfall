-- Nothing is written to Zotero any more, so a list only says whether it
-- shows checkmarks, and a reference's checkmark is the one people see now.
-- The build that is live while this runs can't read Zotero lists until the
-- new one replaces it.
LOCK TABLE "zotero_connections", "zotero_lists", "zotero_references", "zotero_notes" IN ACCESS EXCLUSIVE MODE;--> statement-breakpoint
ALTER TABLE "zotero_lists" ADD COLUMN "checkable" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "zotero_lists" SET "checkable" = true WHERE "checkmark_tag" IS NOT NULL;--> statement-breakpoint
-- A mark that waited for a sync wins over the one a sync read. A mark read
-- from a tag that the list has since replaced doesn't count.
UPDATE "zotero_references" r SET "checked" = coalesce(
  r."pending",
  CASE WHEN l."checkmark_tag" IS NULL OR l."tag_read" = l."checkmark_tag" THEN r."checked" END,
  false
)
FROM "zotero_lists" l
WHERE l."list_id" = r."list_id";--> statement-breakpoint
ALTER TABLE "zotero_references" ALTER COLUMN "checked" SET DEFAULT false;--> statement-breakpoint
ALTER TABLE "zotero_references" ALTER COLUMN "checked" SET NOT NULL;--> statement-breakpoint
-- A sync no longer fails for want of write access, so a list whose latest one
-- did shows its last successful sync.
UPDATE "zotero_lists" SET "last_sync" = jsonb_build_object(
  'kind', 'synced',
  'at', to_char("synced_at" AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
)
WHERE "last_sync"->>'problem' = 'no-write-access';--> statement-breakpoint
ALTER TABLE "zotero_connections" DROP COLUMN "write_access";--> statement-breakpoint
ALTER TABLE "zotero_lists" DROP COLUMN "checkmark_tag";--> statement-breakpoint
ALTER TABLE "zotero_lists" DROP COLUMN "tag_read";--> statement-breakpoint
ALTER TABLE "zotero_references" DROP COLUMN "pending";--> statement-breakpoint
ALTER TABLE "zotero_references" DROP COLUMN "mark_revision";--> statement-breakpoint
DROP TABLE "zotero_notes";
