CREATE TABLE "goal_labels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"goal_id" uuid NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	CONSTRAINT "goal_labels_name_valid" CHECK ("goal_labels"."name" = btrim("goal_labels"."name") and char_length("goal_labels"."name") between 1 and 80 and "goal_labels"."name" !~ U&'[\000A\000D\2028\2029]')
);
--> statement-breakpoint
ALTER TABLE "passages" DROP CONSTRAINT "passages_type_valid";--> statement-breakpoint
ALTER TABLE "zotero_passages" DROP CONSTRAINT "zotero_passages_passage_fk";
--> statement-breakpoint
ALTER TABLE "zotero_references" DROP CONSTRAINT "zotero_references_passage_fk";
--> statement-breakpoint
ALTER TABLE "passages" ALTER COLUMN "name" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD COLUMN "label_id" uuid;--> statement-breakpoint
ALTER TABLE "goal_labels" ADD CONSTRAINT "goal_labels_goal_id_goals_id_fk" FOREIGN KEY ("goal_id") REFERENCES "public"."goals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "goal_labels_goal_id_name_idx" ON "goal_labels" USING btree ("goal_id",lower(btrim("name", U&'\0009\000A\000B\000C\000D\0020\00A0\1680\2000\2001\2002\2003\2004\2005\2006\2007\2008\2009\200A\2028\2029\202F\205F\3000\FEFF')));--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_label_id_goal_labels_id_fk" FOREIGN KEY ("label_id") REFERENCES "public"."goal_labels"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "zotero_passages" ADD CONSTRAINT "zotero_passages_passage_fk" FOREIGN KEY ("goal_id","passage_id") REFERENCES "public"."passages"("goal_id","id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "zotero_references" ADD CONSTRAINT "zotero_references_passage_fk" FOREIGN KEY ("goal_id","passage_id") REFERENCES "public"."passages"("goal_id","id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
DROP INDEX "passages_goal_id_position_idx";--> statement-breakpoint
-- Each goal gets one passage for its habits, one for its tasks and one for its
-- tallies. An older passage of tasks or tallies becomes a label with the same
-- name and ID, and each item keeps its ID, number and history.
DO $$
DECLARE
	counted_before jsonb;
	counted_after jsonb;
	added_habits integer;
	counted CONSTANT text := $count$
		select jsonb_build_object(
			'tasks', (select count(*) from tasks join passages on passages.id = passage_id
				where type in ('task', 'habit') and not recurring),
			'habits', (select count(*) from tasks join passages on passages.id = passage_id
				where type in ('task', 'habit') and recurring),
			'tallies', (select count(*) from tasks join passages on passages.id = passage_id
				where type = 'tally'),
			'tally days', (select count(*) from tally_days join tasks
				on tasks.id = task_id and tasks.goal_id = tally_days.goal_id),
			'check-offs', (select count(*) from events join tasks
				on tasks.goal_id = events.goal_id and task_number::text = source
				where event = 'checking-off'),
			'essays', (select count(*) from passages where type = 'essay'),
			'outline nodes', (select count(*) from essay_outline_nodes),
			'essay notes', (select count(*) from essay_notes),
			'Zotero lists', (select count(*) from zotero_passages join passages
				on passages.id = passage_id),
			'references', (select count(*) from zotero_references)
		)
	$count$;
BEGIN
	EXECUTE counted INTO counted_before;
	counted_before := counted_before || jsonb_build_object('names', (
		select count(*) from passages where type in ('task', 'tally')
	));

	INSERT INTO goal_labels (id, goal_id, name, position)
	SELECT id, goal_id, name, row_number() OVER (PARTITION BY goal_id ORDER BY position) - 1
	FROM passages WHERE type in ('task', 'tally');

	INSERT INTO passages (goal_id, type, position)
	SELECT goals.id, kinds.kind, kinds.place
	FROM goals CROSS JOIN (
		VALUES ('habit', 0), ('task', 1), ('tally', 2)
	) AS kinds (kind, place);

	-- An older passage leads to each kind of item that it held.
	CREATE TEMPORARY TABLE passage_parts ON COMMIT DROP AS
	SELECT older.id AS old_id, newer.id AS new_id, newer.position AS place
	FROM passages AS older
	JOIN passages AS newer ON newer.goal_id = older.goal_id AND newer.name IS NULL
	CROSS JOIN LATERAL (
		SELECT
			coalesce(bool_or(recurring), false) AS has_habits,
			coalesce(bool_or(NOT recurring), true) AS has_tasks
		FROM tasks WHERE tasks.passage_id = older.id
	) AS held
	WHERE older.type in ('task', 'tally') AND older.name IS NOT NULL
		AND CASE newer.type
			WHEN 'habit' THEN older.type = 'task' AND held.has_habits
			WHEN 'task' THEN older.type = 'task' AND held.has_tasks
			ELSE older.type = 'tally'
		END;

	UPDATE tasks
	SET label_id = placed.label_id, passage_id = placed.passage_id, position = placed.position
	FROM (
		SELECT
			tasks.id,
			older.id AS label_id,
			newer.id AS passage_id,
			row_number() OVER (
				PARTITION BY newer.id ORDER BY older.position, tasks.position, tasks.id
			) - 1 AS position
		FROM tasks
		JOIN passages AS older ON older.id = tasks.passage_id
		JOIN passages AS newer ON newer.goal_id = older.goal_id AND newer.name IS NULL
			AND newer.type = CASE
				WHEN older.type = 'task' AND tasks.recurring THEN 'habit' ELSE older.type
			END
	) AS placed
	WHERE tasks.id = placed.id;

	-- A card's row holds two passages at most.
	WITH pins AS (
		SELECT DISTINCT ON (coalesce(new_id, id))
			coalesce(new_id, id) AS id, goal_id, pinned_position, position, place, pinned_row
		FROM passages LEFT JOIN passage_parts ON old_id = id
		WHERE pinned_position IS NOT NULL
		ORDER BY coalesce(new_id, id), pinned_position, position, place
	),
	arranged AS (
		SELECT
			id,
			pinned_row,
			row_number() OVER (
				PARTITION BY goal_id ORDER BY pinned_position, position, place
			) - 1 AS pinned_position,
			row_number() OVER (
				PARTITION BY goal_id, pinned_row ORDER BY pinned_position, position, place
			) AS place
		FROM pins
	)
	UPDATE passages
	SET
		pinned_position = arranged.pinned_position,
		pinned_row = CASE WHEN arranged.place <= 2 THEN arranged.pinned_row END
	FROM arranged WHERE passages.id = arranged.id;

	UPDATE goal_pins SET shown_passage_ids = array(
		SELECT coalesce(new_id, shown.id)
		FROM unnest(shown_passage_ids) WITH ORDINALITY AS shown (id, nth)
		LEFT JOIN passage_parts ON old_id = shown.id
		GROUP BY coalesce(new_id, shown.id)
		ORDER BY min(nth), min(place)
	)
	WHERE shown_passage_ids IS NOT NULL;

	UPDATE action_events SET passage_id = newer.id
	FROM passages AS older
	JOIN passages AS newer ON newer.goal_id = older.goal_id AND newer.type = older.type
		AND newer.name IS NULL
	WHERE action_events.passage_id = older.id AND older.name IS NOT NULL
		AND older.type in ('task', 'tally');

	DELETE FROM passages WHERE type in ('task', 'tally') AND name IS NOT NULL;

	UPDATE passages SET position = placed.position
	FROM (
		SELECT id, 2 + row_number() OVER (PARTITION BY goal_id ORDER BY position, id) AS position
		FROM passages WHERE name IS NOT NULL
	) AS placed
	WHERE passages.id = placed.id;

	-- Every goal starts with two habits. A goal that already has one of them
	-- keeps its own.
	WITH added AS (
		INSERT INTO tasks (
			goal_id, passage_id, text, position, task_number, recurring, recurring_since
		)
		SELECT
			goals.id,
			passages.id,
			habits.text,
			coalesce((
				SELECT max(position) + 1 FROM tasks WHERE passage_id = passages.id
			), 0) + habits.nth - 1,
			goals.next_task_number + row_number() OVER (
				PARTITION BY goals.id ORDER BY habits.nth
			) - 1,
			true,
			now()
		FROM goals
		JOIN passages ON passages.goal_id = goals.id AND passages.type = 'habit'
		CROSS JOIN (VALUES ('Make Progress', 1), ('Make Easier', 2)) AS habits (text, nth)
		WHERE NOT EXISTS (
			SELECT FROM tasks
			WHERE tasks.goal_id = goals.id AND lower(tasks.text) = lower(habits.text)
		)
		RETURNING goal_id
	),
	numbered AS (
		UPDATE goals SET next_task_number = next_task_number + new.habits
		FROM (SELECT goal_id, count(*) AS habits FROM added GROUP BY goal_id) AS new
		WHERE goals.id = new.goal_id
	)
	SELECT count(*) INTO added_habits FROM added;

	EXECUTE counted INTO counted_after;
	counted_after := counted_after || jsonb_build_object(
		'names', (select count(*) from goal_labels),
		'habits', (counted_after->>'habits')::integer - added_habits
	);
	IF counted_before <> counted_after THEN
		RAISE EXCEPTION 'The items in goals changed from % to %', counted_before, counted_after;
	END IF;
	IF EXISTS (SELECT FROM tasks WHERE label_id IS NULL
		AND lower(text) NOT IN ('make progress', 'make easier')) THEN
		RAISE EXCEPTION 'An item lost the name of its passage';
	END IF;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX "passages_goal_id_position_idx" ON "passages" USING btree ("goal_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "passages_goal_id_list_kind_idx" ON "passages" USING btree ("goal_id","type") WHERE "passages"."type" in ('habit', 'task', 'tally');--> statement-breakpoint
CREATE INDEX "tasks_label_id_idx" ON "tasks" USING btree ("label_id");--> statement-breakpoint
ALTER TABLE "passages" ADD CONSTRAINT "passages_named_valid" CHECK (("passages"."name" is null) = ("passages"."type" in ('habit', 'task', 'tally')));--> statement-breakpoint
ALTER TABLE "passages" ADD CONSTRAINT "passages_type_valid" CHECK ("passages"."type" in ('habit', 'task', 'tally', 'zotero-collection', 'essay'));