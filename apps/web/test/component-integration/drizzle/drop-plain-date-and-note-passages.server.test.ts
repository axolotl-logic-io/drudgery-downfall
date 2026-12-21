// drizzle/0136_drop_plain_date_and_note_passages.sql, on a database as the
// site left it: Plain, Dates and Notes passages are deleted with their
// tasks and everything that names them, Home pins lose Coming Up, and the
// day column goes. Task and tally passages are kept as they were.
import { describe, expect, test } from "vitest";
import { migrated } from "./migration-test-kit.ts";

describe("plain, date and note passages migration", () => {
  test("deletes the retired passages and what names them, and keeps the rest", async () => {
    expect.hasAssertions();

    await migrated(
      {
        migration: "0136_drop_plain_date_and_note_passages",
        scratch: "drop_retired_passages",
        // The check counts task notes, whose table 0137 drops.
        until: "0136_drop_plain_date_and_note_passages",
      },
      async (database) => {
        await database.query(`
          WITH owner AS (
            INSERT INTO users (email, name, home_pins)
            VALUES (
              'retired-passages@example.test',
              'Owner',
              '[{"id":"vitals","row":0},{"id":"coming-up","row":1},{"id":"daily","row":1}]'::jsonb
            ) RETURNING id
          ), grimoire AS (
            INSERT INTO quests (user_id, name)
            SELECT id, 'Garden' FROM owner RETURNING id, user_id
          ), passage AS (
            INSERT INTO lists (quest_id, name, type, position)
            SELECT id, name, type, position FROM grimoire
            CROSS JOIN (VALUES
              ('Tasks', 'task', 0),
              ('Ideas', 'plain', 1),
              ('Journal', 'quick-note', 2),
              ('Deadlines', 'date', 3),
              ('Counts', 'tally', 4)
            ) p(name, type, position)
            RETURNING id, quest_id, name, type
          ), task AS (
            INSERT INTO list_items (quest_id, list_id, position, text, task_number, day)
            SELECT quest_id, id, 0, name,
                   CASE WHEN type = 'task' THEN 1 END,
                   CASE WHEN type = 'date' THEN DATE '2026-12-25' END
            FROM passage RETURNING id, quest_id, text
          ), notes AS (
            INSERT INTO list_item_notes (list_item_id, text)
            SELECT id, 'A note' FROM task WHERE text IN ('Tasks', 'Ideas')
          ), tally AS (
            INSERT INTO tally_days (quest_id, list_item_id, local_date, total)
            SELECT quest_id, id, DATE '2026-12-20', 3 FROM task
            WHERE text IN ('Ideas', 'Counts')
          ), changes AS (
            INSERT INTO list_changes (list_id, version, inverse)
            SELECT tasks.id, 1, jsonb_build_object(
              'kind', 'move',
              'before', jsonb_build_object('listId', ideas.id)
            )
            FROM passage tasks, passage ideas
            WHERE tasks.name = 'Tasks' AND ideas.name = 'Ideas'
            UNION ALL
            SELECT id, 2, '{"kind":"remove"}'::jsonb FROM passage WHERE name = 'Tasks'
            UNION ALL
            SELECT id, 1, '{"kind":"remove"}'::jsonb FROM passage WHERE name = 'Ideas'
          )
          INSERT INTO library_pins (user_id, quest_id, position, shown_list_ids)
          SELECT grimoire.user_id, grimoire.id, 0, ARRAY(
            SELECT id FROM passage
            ORDER BY CASE name WHEN 'Counts' THEN 0 WHEN 'Ideas' THEN 1 ELSE 2 END, name
          )
          FROM grimoire
        `);
      },
      async (database) => {
        await expect(
          database.query(`
          WITH owner AS (
            SELECT id, home_pins FROM users
            WHERE email = 'retired-passages@example.test'
          ), grimoire AS (
            SELECT quests.id FROM quests JOIN owner ON owner.id = quests.user_id
          ), passage AS (
            SELECT lists.* FROM lists JOIN grimoire ON grimoire.id = lists.quest_id
          ), task AS (
            SELECT list_items.* FROM list_items
            JOIN grimoire ON grimoire.id = list_items.quest_id
          )
          SELECT
            (SELECT array_agg(name ORDER BY position) FROM passage) AS passages,
            (SELECT array_agg(text ORDER BY text) FROM task) AS tasks,
            (SELECT count(*)::integer FROM list_item_notes
             WHERE list_item_id IN (SELECT id FROM task)) AS notes,
            (SELECT count(*)::integer FROM tally_days
             WHERE quest_id IN (SELECT id FROM grimoire)) AS "tallyDays",
            (SELECT array_agg(inverse ORDER BY version) FROM list_changes
             WHERE list_id IN (SELECT id FROM passage)) AS inverses,
            (SELECT array_agg(l.name ORDER BY s.place)
             FROM library_pins p
             CROSS JOIN unnest(p.shown_list_ids) WITH ORDINALITY s(id, place)
             JOIN lists l ON l.id = s.id
             WHERE p.quest_id IN (SELECT id FROM grimoire)) AS shown,
            (SELECT home_pins FROM owner) AS "homePins",
            (SELECT count(*)::integer FROM information_schema.columns
             WHERE table_name = 'list_items' AND column_name = 'day') AS "dayColumns"
        `),
        ).resolves.toStrictEqual([
          {
            passages: ["Tasks", "Counts"],
            tasks: ["Counts", "Tasks"],
            notes: 1,
            tallyDays: 1,
            inverses: [null, { kind: "remove" }],
            shown: ["Counts", "Tasks"],
            homePins: [
              { id: "vitals", row: 0 },
              { id: "daily", row: 1 },
            ],
            dayColumns: 0,
          },
        ]);
        // A passage of a removed kind can't be made again.
        await expect(
          database.query(
            "INSERT INTO lists (quest_id, name, type, position) SELECT id, 'Notes', 'quick-note', 5 FROM quests",
          ),
        ).rejects.toThrow("lists_type_valid");
      },
    );
  });
});
