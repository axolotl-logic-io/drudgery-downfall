import { describe, expect, test } from "vitest";
import { migrated } from "./migration-test-kit.ts";

describe("new monster roster migration", () => {
  test("moves each fight to the monster that took its monster's place", async () => {
    expect.hasAssertions();

    await migrated(
      {
        migration: "0138_new_monster_roster",
        scratch: "new_monster_roster",
        // These fights have no fighter, which 0140 refuses.
        until: "0138_new_monster_roster",
      },
      async (database) => {
        await database.query(`
          WITH owner AS (
            INSERT INTO users (email, name)
            VALUES ('new-monster-roster@example.test', 'Owner') RETURNING id
          )
          INSERT INTO fights (user_id, monster, started_at, closed_at)
          SELECT id, monster, now(), now()
          FROM owner CROSS JOIN (VALUES
            ('skeleton'), ('ghoul'), ('draugr'),
            ('revenant'), ('wraith'), ('lich')
          ) roster(monster)
        `);
      },
      async (database) => {
        await expect(
          database.query(
            "SELECT array_agg(monster ORDER BY monster) AS monsters FROM fights",
          ),
        ).resolves.toStrictEqual([
          {
            monsters: [
              "daemon",
              "glutton",
              "gnome",
              "ifrit",
              "parasite",
              "troglodyte",
            ],
          },
        ]);
      },
    );
  });
});
