-- Each fight has one fighter, the user who started it, so the fight itself
-- now says when they fled. The build that is live while this runs can't
-- read fights until the new one replaces it, which the owner accepted.
LOCK TABLE "fights", "fighters" IN ACCESS EXCLUSIVE MODE;--> statement-breakpoint
-- Stop, and change nothing, if a fight has no fighter, several, or someone
-- else's: a fight can't hold those, so a person has to look at them first.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "fights" f LEFT JOIN "fighters" p ON p."fight_id" = f."id"
    GROUP BY f."id"
    HAVING count(*) FILTER (WHERE p."user_id" = f."user_id") <> 1 OR count(*) <> 1
  ) THEN
    RAISE EXCEPTION 'A fight does not have exactly one fighter, its own user';
  END IF;
END;
$$;--> statement-breakpoint
UPDATE "fights" f SET "fled_at" = least(f."fled_at", p."left_at")
FROM "fighters" p
WHERE p."fight_id" = f."id" AND p."user_id" = f."user_id" AND p."reason" = 'fled';--> statement-breakpoint
-- Fighters who left for a reason the site no longer uses: the fight closed.
UPDATE "fights" f SET "closed_at" = least(f."closed_at", p."left_at")
FROM "fighters" p
WHERE p."fight_id" = f."id" AND p."user_id" = f."user_id" AND p."reason" IN ('removed', 'release');--> statement-breakpoint
DROP TABLE "fighters" CASCADE;
