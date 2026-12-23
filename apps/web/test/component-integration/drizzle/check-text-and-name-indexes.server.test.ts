// drizzle/0143_check_text_and_name_indexes.sql, on a database as the site left
// it: rows that keep the code's rules pass, and one that breaks a check stops
// the migration.
import { getTableName } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { describe, expect, test } from "vitest";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passages, tasks } from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { migrated } from "./migration-test-kit.ts";

const MIGRATION = {
  migration: "0143_check_text_and_name_indexes",
  scratch: "check_text",
};

// A user with a grimoire that has one passage and one task.
function saved({
  user = "'Ada'",
  grimoire = "'Thesis'",
  context = "null",
  passage = "'Reading'",
  task = "'Read a chapter'",
}: {
  readonly user?: string;
  readonly grimoire?: string;
  readonly context?: string;
  readonly passage?: string;
  readonly task?: string;
}): string {
  return `
    WITH owner AS (
      INSERT INTO users (email, name)
      VALUES ('owner@example.test', ${user}) RETURNING id
    ), grimoire AS (
      INSERT INTO quests (user_id, name, starting_context)
      SELECT id, ${grimoire}, ${context} FROM owner RETURNING id
    ), passage AS (
      INSERT INTO lists (quest_id, name, type, position)
      SELECT id, ${passage}, 'task', 0 FROM grimoire RETURNING id, quest_id
    ), task AS (
      INSERT INTO list_items (quest_id, list_id, position, text)
      SELECT quest_id, id, 0, ${task} FROM passage RETURNING id
    )
    INSERT INTO events (user_id, event, source, check_off_cadence)
    SELECT owner.id, 'checking-off', task.id, NULL FROM owner, task
  `;
}

// The names that a table file gives its indexes and unique constraints.
function namedIn(table: PgTable): (string | undefined)[] {
  const { indexes, uniqueConstraints } = getTableConfig(table);
  return [
    ...indexes.map(({ config }) => config.name),
    ...uniqueConstraints.map(({ name }) => name),
  ];
}

describe("text checks migration", () => {
  test("keeps the longest texts that the site saves, and names the indexes as the tables do", async () => {
    expect.hasAssertions();

    await migrated(
      MIGRATION,
      async (database) => {
        await database.query(
          saved({
            grimoire: "repeat('g', 80)",
            context: "repeat('c', 2000)",
            passage: "repeat('p', 80)",
            task: "repeat('t', 200)",
          }),
        );
      },
      async (database) => {
        const tables = [grimoires, passages, tasks, tallyDays];
        const names = tables.map(getTableName);
        await expect(
          database.query(`
            SELECT indexname AS name FROM pg_indexes
            WHERE tablename IN (${names.map((name) => `'${name}'`).join(", ")})
              AND indexname NOT LIKE '%_pkey'
            ORDER BY indexname COLLATE "C"
          `),
        ).resolves.toStrictEqual(
          tables
            .flatMap(namedIn)
            .toSorted()
            .map((name) => ({ name })),
        );
      },
    );
  });

  test.each([
    ["users_name_line_breaks_valid", { user: "chr(8232)" }],
    ["quests_name_valid", { grimoire: "E'The\\tsis'" }],
    ["quests_starting_context_valid", { context: "repeat('c', 2001)" }],
    ["lists_name_valid", { passage: "' Reading'" }],
    ["list_items_text_valid", { task: "E'Read\\na chapter'" }],
  ])("stops when a row breaks %s", async (constraint, broken) => {
    expect.hasAssertions();

    await expect(
      migrated(
        MIGRATION,
        async (database) => {
          await database.query(saved(broken));
        },
        () => expect.unreachable("The migration ran"),
      ),
    ).rejects.toMatchObject({ cause: { code: "23514", constraint } });
  });
});
