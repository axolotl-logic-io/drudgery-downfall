-- A lure unlocks a monster, in place of circles of experience. Everyone gets the
-- lures of the monsters that they have fought for free. A monster that they had
-- unlocked but never fought needs a lure. The build that is live during a
-- release doesn't read this table.
CREATE TABLE "lures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"owner_id" uuid NOT NULL,
	"monster" text NOT NULL,
	"price" integer NOT NULL,
	"bought_at" timestamp with time zone NOT NULL,
	CONSTRAINT "lures_owner_id_monster_unique" UNIQUE("owner_id","monster")
);
--> statement-breakpoint
ALTER TABLE "lures" ADD CONSTRAINT "lures_owner_id_users_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
INSERT INTO "lures" ("owner_id", "monster", "price", "bought_at")
SELECT DISTINCT "fighters"."user_id", "skirmishes"."monster", 0, now()
FROM "skirmish_fighters" AS "fighters"
	JOIN "skirmishes" ON "skirmishes"."id" = "fighters"."skirmish_id"
ON CONFLICT DO NOTHING;
