// drizzle/0145_remove_schedule_pins.sql, on a database as the site left it:
// people who pinned Today's schedule to Home keep only their other pins.
import { expect, test } from "vitest";
import { migrated } from "./migration-test-kit.ts";

test("the schedule pins migration removes that pin and keeps the others in order", async () => {
  expect.hasAssertions();

  await migrated(
    {
      migration: "0145_remove_schedule_pins",
      scratch: "remove_schedule_pins",
    },
    async (database) => {
      await database.query(`
        INSERT INTO users (email, name, home_pins) VALUES
          ('all@example.test', 'Every pin', '[
            {"id":"recurring","row":0}, {"id":"activities","row":0},
            {"id":"vitals","row":1}, {"id":"fight","row":null}
          ]'),
          ('one@example.test', 'Only the schedule', '[{"id":"activities","row":0}]'),
          ('other@example.test', 'Other pins', '[{"id":"fight","row":3}]'),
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
            name: "Every pin",
            pins: [
              { id: "recurring", row: 0 },
              { id: "vitals", row: 1 },
              { id: "fight", row: null },
            ],
          },
          { name: "Only the schedule", pins: [] },
          { name: "Other pins", pins: [{ id: "fight", row: 3 }] },
          { name: "No pins", pins: [] },
          { name: "Unchanged", pins: null },
        ]),
      );
    },
  );
});
