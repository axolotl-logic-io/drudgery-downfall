// drizzle/0141_keep_zotero_marks_in_the_app.sql, on a database as the site
// left it: people keep the checkmarks they see, sent to Zotero or not.
import { expect, test } from "vitest";
import { migrated } from "./migration-test-kit.ts";

test("zotero marks migration keeps the marks each passage shows and the ones that waited", async () => {
  expect.hasAssertions();

  await migrated(
    {
      migration: "0141_keep_zotero_marks_in_the_app",
      scratch: "keep_zotero_marks",
    },
    async (database) => {
      await database.query(`
        WITH cases (name, checkmark_tag, tag_read) AS (
          VALUES ('new tag', 'done', 'read'), ('off', NULL, 'read'), ('on', 'read', 'read')
        ), owner AS (
          INSERT INTO users (email, name) VALUES ('owner@example.test', 'Owner')
          RETURNING id
        ), grimoire AS (
          INSERT INTO quests (user_id, name) SELECT id, 'Thesis' FROM owner
          RETURNING id
        ), added AS (
          INSERT INTO lists (quest_id, name, type, position)
          SELECT grimoire.id, name, 'zotero-collection', row_number() OVER ()
          FROM grimoire, cases
          RETURNING id, quest_id, name
        ), zotero AS (
          INSERT INTO zotero_lists
            (list_id, quest_id, zotero_user_id, collection_key, collection_name,
             checkmark_tag, tag_read, synced_at, last_sync)
          SELECT id, quest_id, '1', 'AAAAAAAA', name, checkmark_tag, tag_read,
                 '2026-12-01T10:00:00Z', '{"kind":"failed","problem":"no-write-access"}'
          FROM added JOIN cases USING (name)
          RETURNING list_id, quest_id
        )
        INSERT INTO zotero_references
          (quest_id, list_id, item_key, position, entry, search_text, checked, pending)
        SELECT quest_id, list_id, item_key, 0, '[]', '', checked, pending
        FROM zotero, (
          VALUES ('checked', true, NULL), ('never read', NULL, NULL),
                 ('waits checked', false, true), ('waits unchecked', true, false)
        ) AS marks (item_key, checked, pending)
      `);
    },
    async (database) => {
      await expect(
        database.query(`
          SELECT collection_name AS name, checkable, last_sync AS sync,
                 array_agg(item_key ORDER BY item_key) FILTER (WHERE checked) AS checked
          FROM zotero_passages JOIN zotero_references USING (passage_id)
          GROUP BY passage_id
          ORDER BY name
        `),
      ).resolves.toStrictEqual(
        [
          {
            name: "new tag",
            checkable: true,
            checked: ["waits checked"],
          },
          {
            name: "off",
            checkable: false,
            checked: ["checked", "waits checked"],
          },
          {
            name: "on",
            checkable: true,
            checked: ["checked", "waits checked"],
          },
        ].map((passage) => ({
          ...passage,
          sync: { kind: "synced", at: "2026-12-01T10:00:00.000Z" },
        })),
      );
    },
  );
});
