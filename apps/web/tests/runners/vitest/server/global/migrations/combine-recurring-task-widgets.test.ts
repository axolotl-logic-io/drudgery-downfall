// drizzle/0144_combine_recurring_task_widgets.sql, on a database as the site
// left it: people who pinned Daily, Weekly or Monthly tasks to Home have
// Recurring tasks there instead.
import { expect, test } from "vitest";
import { migrated } from "./migration-test-kit.ts";

test("the recurring tasks migration puts one widget where the first of the three was", async () => {
  expect.hasAssertions();

  await migrated(
    {
      migration: "0144_combine_recurring_task_widgets",
      scratch: "combine_recurring",
    },
    async (database) => {
      await database.query(`
        INSERT INTO users (email, name, home_pins) VALUES
          ('all@example.test', 'All three', '[
            {"id":"vitals","row":0}, {"id":"weekly","row":0},
            {"id":"daily","row":1}, {"id":"fight","row":2},
            {"id":"monthly","row":2}
          ]'),
          ('one@example.test', 'Only monthly', '[{"id":"monthly","row":null}]'),
          ('other@example.test', 'Other pins', '[{"id":"activities","row":3}]'),
          ('none@example.test', 'No pins', '[]'),
          ('new@example.test', 'Unchanged', NULL)
      `);
    },
    async (database) => {
      await expect(
        database.query("SELECT name, home_pins AS pins FROM users"),
      ).resolves.toStrictEqual(
        expect.arrayContaining([
          {
            name: "All three",
            pins: [
              { id: "vitals", row: 0 },
              { id: "recurring", row: 0 },
              { id: "fight", row: 2 },
            ],
          },
          { name: "Only monthly", pins: [{ id: "recurring", row: null }] },
          { name: "Other pins", pins: [{ id: "activities", row: 3 }] },
          { name: "No pins", pins: [] },
          { name: "Unchanged", pins: null },
        ]),
      );
    },
  );
});
