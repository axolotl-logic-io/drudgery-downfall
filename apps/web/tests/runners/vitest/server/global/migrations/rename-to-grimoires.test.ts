// drizzle/0143_rename_to_grimoires_and_check_text.sql, on a database as the
// site left it: every row stays under the new names, and a row that breaks a
// new check stops the migration.
import { getTableName } from "drizzle-orm";
import { getTableConfig, type PgTable } from "drizzle-orm/pg-core";
import { describe, expect, test } from "vitest";
import {
  GRIMOIRE_NAME_MAX,
  STARTING_CONTEXT_MAX,
} from "@/constants/features/grimoires/grimoires.ts";
import {
  PASSAGE_WORD_MAX,
  TASK_LINE_MAX,
} from "@/constants/features/passages/passages.ts";
import {
  essayCitations,
  essayNotes,
  essayWordChanges,
  outlineNodes,
} from "@/server/shared/db/tables/essays.ts";
import { events, sharedHealing } from "@/server/shared/db/tables/events.ts";
import { fightRecords } from "@/server/shared/db/tables/fights.ts";
import {
  grimoireInvitations,
  grimoireMembers,
} from "@/server/shared/db/tables/grimoire-members.ts";
import { grimoirePins } from "@/server/shared/db/tables/grimoire-pins.ts";
import { grimoires } from "@/server/shared/db/tables/grimoires.ts";
import { passageChanges } from "@/server/shared/db/tables/passage-changes.ts";
import {
  passageSchedules,
  passages,
  tasks,
} from "@/server/shared/db/tables/passages.ts";
import { tallyDays } from "@/server/shared/db/tables/tallies.ts";
import { users } from "@/server/shared/db/tables/users.ts";
import {
  zoteroAuthorizations,
  zoteroPassages,
  zoteroReferences,
} from "@/server/shared/db/tables/zotero.ts";
import { migrated } from "./migration-test-kit.ts";

const MIGRATION = {
  migration: "0143_rename_to_grimoires_and_check_text",
  scratch: "rename_to_grimoires",
};

// The tables that the migration changes.
const TABLES: readonly PgTable[] = [
  essayCitations,
  essayNotes,
  essayWordChanges,
  outlineNodes,
  events,
  sharedHealing,
  fightRecords,
  grimoireInvitations,
  grimoireMembers,
  grimoirePins,
  grimoires,
  passageChanges,
  passageSchedules,
  passages,
  tasks,
  tallyDays,
  users,
  zoteroAuthorizations,
  zoteroPassages,
  zoteroReferences,
];

// A user with a grimoire that has an essay and a passage with one task, and a
// row in each table that the migration renames or gives a check.
function saved({
  user = "'Ada'",
  grimoire = "'Thesis'",
  context = "null",
  passage = "'Reading'",
  task = "'Read a chapter'",
  cadence = "'daily'",
  kind = "'save'",
  citation = "'(Woolf 12)'",
}: {
  readonly user?: string;
  readonly grimoire?: string;
  readonly context?: string;
  readonly passage?: string;
  readonly task?: string;
  readonly cadence?: string;
  readonly kind?: string;
  readonly citation?: string;
}): string {
  return `
    WITH owner AS (
      INSERT INTO users (email, name)
      VALUES ('owner@example.test', ${user}) RETURNING id
    ), guest AS (
      INSERT INTO users (email, name)
      VALUES ('guest@example.test', 'Guest') RETURNING id
    ), grimoire AS (
      INSERT INTO quests (user_id, name, starting_context)
      SELECT id, ${grimoire}, ${context} FROM owner RETURNING id
    ), member AS (
      INSERT INTO quest_members (quest_id, user_id)
      SELECT grimoire.id, guest.id FROM grimoire, guest
    ), invitation AS (
      INSERT INTO quest_invitations (quest_id, invitee_id)
      SELECT grimoire.id, guest.id FROM grimoire, guest
    ), passage AS (
      INSERT INTO lists (quest_id, name, type, position)
      SELECT id, ${passage}, 'task', 0 FROM grimoire RETURNING id, quest_id
    ), essay AS (
      INSERT INTO lists (quest_id, name, type, position)
      SELECT id, 'Essay', 'essay', 1 FROM grimoire RETURNING id
    ), collection AS (
      INSERT INTO lists (quest_id, name, type, position)
      SELECT id, 'Sources', 'zotero-collection', 2 FROM grimoire
      RETURNING id, quest_id
    ), source AS (
      INSERT INTO zotero_lists
        (list_id, quest_id, zotero_user_id, collection_key, collection_name, last_sync)
      SELECT id, quest_id, '1', 'AAAAAAAA', 'Sources', '{}' FROM collection
    ), pin AS (
      INSERT INTO library_pins (user_id, quest_id, position, shown_list_ids)
      SELECT owner.id, quest_id, 0, ARRAY[passage.id] FROM owner, passage
    ), task AS (
      INSERT INTO list_items (quest_id, list_id, position, text)
      SELECT quest_id, id, 0, ${task} FROM passage
      RETURNING id, list_id, quest_id
    ), change AS (
      INSERT INTO list_changes (list_id, version) SELECT list_id, 1 FROM task
    ), tally AS (
      INSERT INTO tally_days (quest_id, list_item_id, local_date, total)
      SELECT quest_id, id, '2026-12-01', 3 FROM task
    ), words AS (
      INSERT INTO essay_word_changes
        (essay_id, user_id, at, words_before, words_after, kind, ends_change)
      SELECT essay.id, owner.id, now(), 0, 5, ${kind}, true FROM essay, owner
    ), node AS (
      INSERT INTO essay_outline_nodes (essay_id, position, kind, content)
      SELECT id, 0, 'paragraph', 'Draft' FROM essay RETURNING id
    ), citation AS (
      INSERT INTO essay_citations
        (node_id, work_key, works_cited, default_text, own_text)
      SELECT id, 'work', '{}', '(Woolf)', ${citation} FROM node
    )
    INSERT INTO events
      (user_id, event, quest_id, earned_quest_id, source, check_off_cadence)
    SELECT owner.id, 'checking-off', quest_id, quest_id, task.id, ${cadence}
    FROM owner, task
  `;
}

// The names that a table file gives its constraints and indexes.
function namedIn(table: PgTable): string[] {
  const { checks, columns, foreignKeys, indexes, uniqueConstraints } =
    getTableConfig(table);
  return [
    ...checks.map(({ name }) => name),
    ...foreignKeys.map((key) => key.getName()),
    ...indexes.map(({ config }) => config.name),
    ...uniqueConstraints.map(({ name }) => name),
    ...columns.map(({ isUnique, uniqueName }) =>
      isUnique ? uniqueName : undefined,
    ),
  ].filter((name) => name !== undefined);
}

describe("rename to grimoires migration", () => {
  test("keeps every row, with the longest texts that the site saves, under the names in the table files", async () => {
    expect.hasAssertions();

    await migrated(
      MIGRATION,
      async (database) => {
        await database.query(
          saved({
            grimoire: `repeat('g', ${GRIMOIRE_NAME_MAX})`,
            context: `repeat('c', ${STARTING_CONTEXT_MAX})`,
            passage: `repeat('p', ${PASSAGE_WORD_MAX})`,
            task: `repeat('t', ${TASK_LINE_MAX})`,
            citation: `repeat('o', ${PASSAGE_WORD_MAX})`,
          }),
        );
      },
      async (database) => {
        const names = TABLES.map((table) => `'${getTableName(table)}'`);
        const inTables = `IN (${names.join(", ")})`;
        const found = await database.query(`
          SELECT conname AS name FROM pg_constraint
          WHERE conrelid::regclass::text ${inTables} AND contype <> 'p'
          UNION
          SELECT indexname FROM pg_indexes
          WHERE tablename ${inTables} AND indexname NOT LIKE '%_pkey'
        `);
        expect(new Set(found)).toStrictEqual(
          new Set(TABLES.flatMap(namedIn).map((name) => ({ name }))),
        );
        await expect(
          database.query(`
            SELECT passages.name, text, total::integer, member.user_id = invitee_id AS guest,
                   shown_passage_ids = ARRAY[passages.id] AS shown,
                   passage_changes.version, zotero_passages.collection_name AS source,
                   earned_grimoire_id = grimoires.id AS earned
            FROM grimoires
              JOIN grimoire_members AS member ON member.grimoire_id = grimoires.id
              JOIN grimoire_invitations AS invited ON invited.grimoire_id = grimoires.id
              JOIN grimoire_pins ON grimoire_pins.grimoire_id = grimoires.id
              JOIN passages ON passages.grimoire_id = grimoires.id
              JOIN tasks ON tasks.passage_id = passages.id
              JOIN tally_days ON tally_days.task_id = tasks.id
              JOIN passage_changes ON passage_changes.passage_id = passages.id
              JOIN zotero_passages ON zotero_passages.grimoire_id = grimoires.id
              JOIN events ON events.grimoire_id = grimoires.id
          `),
        ).resolves.toStrictEqual([
          {
            name: "p".repeat(PASSAGE_WORD_MAX),
            text: "t".repeat(TASK_LINE_MAX),
            total: 3,
            guest: true,
            shown: true,
            version: 1,
            source: "Sources",
            earned: true,
          },
        ]);
      },
    );
  });

  test.for<readonly [string, Parameters<typeof saved>[0]]>([
    ["users_name_line_breaks_valid", { user: "chr(8232)" }],
    ["grimoires_name_valid", { grimoire: "E'The\\tsis'" }],
    ["grimoires_starting_context_valid", { context: "repeat('c', 2001)" }],
    ["passages_name_valid", { passage: "' Reading'" }],
    ["tasks_text_valid", { task: "E'Read\\na chapter'" }],
    ["events_check_off_cadence_valid", { cadence: "'yearly'" }],
    ["essay_word_changes_kind_valid", { kind: "'paste'" }],
    ["essay_citations_own_text_valid", { citation: "''" }],
  ])("stops when a row breaks %s", async ([constraint, broken]) => {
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
