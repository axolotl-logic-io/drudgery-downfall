CREATE TABLE "library_pins" (
	"user_id" uuid NOT NULL,
	"quest_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"row" integer,
	"shown_list_ids" uuid[],
	CONSTRAINT "library_pins_user_quest_unique" UNIQUE("user_id","quest_id")
);
--> statement-breakpoint
ALTER TABLE "library_pins" ADD CONSTRAINT "library_pins_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_pins" ADD CONSTRAINT "library_pins_quest_id_quests_id_fk" FOREIGN KEY ("quest_id") REFERENCES "public"."quests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "library_pins_quest_id_idx" ON "library_pins" USING btree ("quest_id");
--> statement-breakpoint
-- A release can still be serving the previous build when it runs this
-- migration. Pin Life at insertion so either build creates its pin.
CREATE FUNCTION "pin_new_life"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    -- Serialize with the account's Library writes.
    PERFORM "id" FROM "users" WHERE "id" = NEW."user_id" FOR NO KEY UPDATE;
    INSERT INTO "library_pins" ("user_id", "quest_id", "position")
    SELECT NEW."user_id", NEW."id", coalesce(max("position"), -1) + 1
    FROM "library_pins" WHERE "user_id" = NEW."user_id";
    RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "quests_pin_new_life" AFTER INSERT ON "quests"
FOR EACH ROW WHEN (NEW."life") EXECUTE FUNCTION "pin_new_life"();
--> statement-breakpoint
INSERT INTO "library_pins" ("user_id", "quest_id", "position")
SELECT "user_id", "id", 0 FROM "quests" WHERE "life";
