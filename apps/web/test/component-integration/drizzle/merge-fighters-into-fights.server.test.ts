// drizzle/0140_merge_fighters_into_fights.sql, on a database as the site
// left it: each fight takes its fighter's flee, and the fighters table goes.
import { describe, expect, test } from "vitest";
import { migrated } from "./migration-test-kit.ts";

describe("fighters migration", () => {
  test("moves when each user fled or left to the fight and drops the fighters", async () => {
    expect.hasAssertions();

    await migrated(
      {
        migration: "0140_merge_fighters_into_fights",
        scratch: "merge_fighters",
      },
      async (database) => {
        // One user for each fight, as a user has one open fight at most.
        await database.query(`
          WITH cases (name, closed_at, left_at, reason) AS (
            VALUES
              ('closed', '2026-12-03Z'::timestamptz, '2026-12-03Z'::timestamptz, 'closed'),
              ('fled', NULL, '2026-12-02Z', 'fled'),
              ('fled, then closed', '2026-12-03Z', '2026-12-02Z', 'fled'),
              ('open', NULL, NULL, NULL),
              ('released', NULL, '2026-12-02Z', 'release')
          ), owners AS (
            INSERT INTO users (email, name)
            SELECT md5(name) || '@example.test', name FROM cases
            RETURNING id, name
          ), started AS (
            INSERT INTO fights (user_id, monster, started_at, closed_at)
            SELECT id, 'gnome', '2026-12-01Z', closed_at
            FROM owners JOIN cases USING (name)
            RETURNING id, user_id, started_at
          )
          INSERT INTO fighters (fight_id, user_id, joined_at, left_at, reason)
          SELECT started.id, user_id, started_at, left_at, reason
          FROM started
          JOIN owners ON owners.id = user_id
          JOIN cases USING (name)
        `);
      },
      async (database) => {
        await expect(
          database.query(`
          SELECT name,
                 (fled_at AT TIME ZONE 'UTC')::date::text AS fled,
                 (closed_at AT TIME ZONE 'UTC')::date::text AS closed
          FROM fights JOIN users ON users.id = user_id
          ORDER BY name COLLATE "C"
        `),
        ).resolves.toStrictEqual([
          { name: "closed", fled: null, closed: "2026-12-03" },
          { name: "fled", fled: "2026-12-02", closed: null },
          {
            name: "fled, then closed",
            fled: "2026-12-02",
            closed: "2026-12-03",
          },
          { name: "open", fled: null, closed: null },
          { name: "released", fled: null, closed: "2026-12-02" },
        ]);
        await expect(
          database.query("SELECT to_regclass('fighters') AS fighters"),
        ).resolves.toStrictEqual([{ fighters: null }]);
      },
    );
  });

  test("stops when a fight has no fighter", async () => {
    expect.hasAssertions();

    await expect(
      migrated(
        {
          migration: "0140_merge_fighters_into_fights",
          scratch: "merge_fighters",
        },
        async (database) => {
          await database.query(`
            WITH owner AS (
              INSERT INTO users (email, name)
              VALUES ('no-fighter@example.test', 'Owner') RETURNING id
            )
            INSERT INTO fights (user_id, monster, started_at)
            SELECT id, 'gnome', now() FROM owner
          `);
        },
        () => expect.unreachable("The migration ran"),
      ),
    ).rejects.toMatchObject({
      cause: {
        message: "A fight does not have exactly one fighter, its own user",
      },
    });
  });
});
