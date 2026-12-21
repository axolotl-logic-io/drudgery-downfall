import { describe, expect, test } from "vitest";
import { migrated } from "./migration-test-kit.ts";

describe("passage schedules migration", () => {
  test("drops Schedule passages and their activities, and keeps other passages", async () => {
    expect.hasAssertions();

    await migrated(
      {
        migration: "0135_passage_schedules",
        scratch: "passage_schedules",
        // The check counts task notes, whose table 0137 drops.
        until: "0136_drop_plain_date_and_note_passages",
      },
      async (database) => {
        await database.query(`
          WITH owner AS (
            INSERT INTO users (email, name)
            VALUES ('passage-schedules@example.test', 'Owner') RETURNING id
          ), grimoire AS (
            INSERT INTO quests (user_id, name)
            SELECT id, 'Garden' FROM owner RETURNING id
          ), passage AS (
            INSERT INTO lists (quest_id, name, type, position)
            SELECT id, name, type, position FROM grimoire
            CROSS JOIN (VALUES ('Week', 'schedule', 0), ('Chores', 'task', 1))
              p(name, type, position)
            RETURNING id, quest_id, type
          ), task AS (
            INSERT INTO list_items (quest_id, list_id, position, text, activity)
            SELECT quest_id, id, 0, type,
                   CASE WHEN type = 'schedule' THEN
                     '{"days":[1],"startMinute":0,"endMinute":60,"color":0,"passageIds":[],"taskIds":[]}'::jsonb
                   END
            FROM passage RETURNING id
          ), notes AS (
            INSERT INTO list_item_notes (list_item_id, text)
            SELECT id, 'A note' FROM task
          )
          INSERT INTO list_changes (list_id, version, inverse)
          SELECT id, 1, '{"kind":"remove"}'::jsonb FROM passage
        `);
      },
      async (database) => {
        await expect(
          database.query(`
          SELECT
            (SELECT array_agg(type ORDER BY type) FROM lists) AS types,
            (SELECT array_agg(text) FROM list_items) AS tasks,
            (SELECT count(*)::integer FROM list_item_notes) AS notes,
            (SELECT count(*)::integer FROM list_changes) AS changes,
            (SELECT count(*)::integer FROM passage_schedules) AS schedules,
            to_regclass('activities') AS activities
        `),
        ).resolves.toStrictEqual([
          {
            types: ["task", "task"],
            tasks: ["task"],
            notes: 1,
            changes: 1,
            schedules: 0,
            activities: null,
          },
        ]);
      },
    );
  });
});
