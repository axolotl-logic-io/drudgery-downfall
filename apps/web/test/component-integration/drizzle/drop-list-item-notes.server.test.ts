// drizzle/0137_drop_list_item_notes.sql, on a database as the site left
// it: the retired task notes table goes, with any notes in it, and the
// tasks stay.
import { describe, expect, test } from "vitest";
import { migrated } from "./migration-test-kit.ts";

describe("task notes migration", () => {
  test("drops the task notes table and keeps the tasks", async () => {
    expect.hasAssertions();

    await migrated(
      {
        migration: "0137_drop_list_item_notes",
        scratch: "drop_list_item_notes",
      },
      async (database) => {
        await database.query(`
          WITH owner AS (
            INSERT INTO users (email, name)
            VALUES ('task-notes@example.test', 'Owner') RETURNING id
          ), grimoire AS (
            INSERT INTO quests (user_id, name)
            SELECT id, 'Garden' FROM owner RETURNING id
          ), passage AS (
            INSERT INTO lists (quest_id, name, type, position)
            SELECT id, 'Chores', 'task', 0 FROM grimoire
            RETURNING id, quest_id
          ), task AS (
            INSERT INTO list_items (quest_id, list_id, position, text, task_number)
            SELECT quest_id, id, 0, 'Water the beans', 1 FROM passage
            RETURNING id
          )
          INSERT INTO list_item_notes (list_item_id, text)
          SELECT id, 'Use the rain barrel' FROM task
        `);
      },
      async (database) => {
        await expect(
          database.query(`
          SELECT
            (SELECT array_agg(text) FROM list_items) AS tasks,
            to_regclass('list_item_notes') AS notes
        `),
        ).resolves.toStrictEqual([{ tasks: ["Water the beans"], notes: null }]);
      },
    );
  });
});
