-- Both kinds of fight share the skirmish tables now. A live fight has a timer,
-- and a correspondence fight has none. The site no longer uses the table fights,
-- but the build that is live while this runs still reads it, so it stays. A later
-- release must drop it.
LOCK TABLE "fights", "skirmishes", "skirmish_fighters" IN SHARE ROW EXCLUSIVE MODE;--> statement-breakpoint
CREATE TABLE "skirmish_words" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"skirmish_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"at" timestamp with time zone NOT NULL,
	"words" integer NOT NULL,
	CONSTRAINT "skirmish_words_valid" CHECK ("skirmish_words"."words" > 0)
);
--> statement-breakpoint
ALTER TABLE "action_events" DROP CONSTRAINT "action_events_fight_id_fights_id_fk";
--> statement-breakpoint
ALTER TABLE "page_views" DROP CONSTRAINT "page_views_fight_id_fights_id_fk";
--> statement-breakpoint
ALTER TABLE "skirmishes" ALTER COLUMN "work_minutes" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "skirmishes" ALTER COLUMN "break_minutes" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "skirmish_fighters" ADD COLUMN "result" jsonb;--> statement-breakpoint
ALTER TABLE "skirmish_words" ADD CONSTRAINT "skirmish_words_skirmish_id_skirmishes_id_fk" FOREIGN KEY ("skirmish_id") REFERENCES "public"."skirmishes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skirmish_words" ADD CONSTRAINT "skirmish_words_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "skirmish_words_skirmish_id_idx" ON "skirmish_words" USING btree ("skirmish_id");--> statement-breakpoint
CREATE INDEX "skirmish_words_user_id_idx" ON "skirmish_words" USING btree ("user_id");--> statement-breakpoint
-- Copy each Badlands fight, under the same id, to a correspondence fight that
-- its user hosts alone. It starts closed, so nobody joins until they open it.
DO $$
DECLARE
  characters constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  fight record;
  new_code text;
BEGIN
  FOR fight IN
    SELECT f.*,
      f."result" ->> 'outcome' IN ('slaying', 'defeated', 'fled')
        AND f."result" ->> 'endedAt' ~ '^\d{4}-\d{2}-\d{2}T[\d:.]+Z$' AS is_saved
    FROM "fights" f
    ORDER BY f."started_at", f."id"
  LOOP
    LOOP
      SELECT string_agg(substr(characters, 1 + floor(random() * length(characters))::int, 1), '')
      INTO new_code
      FROM generate_series(1, 6);
      EXIT WHEN NOT EXISTS (SELECT FROM "skirmishes" WHERE "code" = new_code);
    END LOOP;
    INSERT INTO "skirmishes" ("id", "code", "host_id", "monster", "is_open", "started_at", "ended_at", "outcome")
    VALUES (
      fight."id", new_code, fight."user_id", fight."monster", false, fight."started_at",
      CASE WHEN fight.is_saved THEN (fight."result" ->> 'endedAt')::timestamptz ELSE fight."fled_at" END,
      CASE
        WHEN fight.is_saved THEN fight."result" ->> 'outcome'
        WHEN fight."fled_at" IS NOT NULL THEN 'fled'
      END
    );
    -- A closed fight without a result ended just before closed_at. The site
    -- works out how from the work below.
    INSERT INTO "skirmish_fighters" ("skirmish_id", "user_id", "nickname", "joined_at", "left_at", "result")
    VALUES (
      fight."id", fight."user_id", 'Host', fight."started_at",
      CASE WHEN fight.is_saved IS NOT TRUE AND fight."fled_at" IS NULL THEN fight."closed_at" END,
      CASE WHEN fight.is_saved THEN fight."result" END
    );
  END LOOP;
END;
$$;--> statement-breakpoint
-- The work that hurt each monster. A task that already hit the monster of a
-- live fight stays with that one, because a task hits only one monster now.
UPDATE "events" e SET "skirmish_id" = s."id"
FROM "skirmishes" s, "fights" f
WHERE f."id" = s."id"
  AND e."user_id" = f."user_id"
  AND e."event" = 'checking-off'
  AND e."skirmish_id" IS NULL
  AND e."recorded_at" > f."started_at"
  AND e."recorded_at" <= coalesce(s."ended_at", f."closed_at", 'infinity');--> statement-breakpoint
WITH changes AS (
  SELECT c.*, (c."at" AT TIME ZONE u."time_zone")::date AS day
  FROM "essay_word_changes" c
  JOIN "passages" p ON p."id" = c."essay_id"
  JOIN "grimoires" g ON g."id" = p."grimoire_id"
  JOIN "users" u ON u."id" = g."user_id"
),
totals AS (
  SELECT *, sum("words_after" - "words_before") OVER (PARTITION BY "essay_id", day ORDER BY "id") AS total
  FROM changes
),
gains AS (
  SELECT *, total - greatest(0, max(total) FILTER (WHERE "ends_change") OVER (
    PARTITION BY "essay_id", day ORDER BY "id" ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
  )) AS words
  FROM totals
)
INSERT INTO "skirmish_words" ("skirmish_id", "user_id", "at", "words")
SELECT s."id", f."user_id", w."at", w.words::int
FROM gains w
JOIN "fights" f ON f."user_id" = w."user_id"
JOIN "skirmishes" s ON s."id" = f."id"
WHERE f."monster" IN ('troglodyte', 'daemon')
  AND w."kind" = 'save' AND w."ends_change" AND w.words > 0
  AND w."at" > f."started_at"
  AND w."at" <= coalesce(s."ended_at", f."closed_at", 'infinity');--> statement-breakpoint
ALTER TABLE "action_events" ADD CONSTRAINT "action_events_fight_id_skirmishes_id_fk" FOREIGN KEY ("fight_id") REFERENCES "public"."skirmishes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "page_views" ADD CONSTRAINT "page_views_fight_id_skirmishes_id_fk" FOREIGN KEY ("fight_id") REFERENCES "public"."skirmishes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "skirmishes" ADD CONSTRAINT "skirmishes_timer_valid" CHECK (("skirmishes"."work_minutes" is null) = ("skirmishes"."break_minutes" is null));