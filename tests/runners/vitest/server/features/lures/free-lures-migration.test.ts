import { cp, mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { scratchDatabase } from "#tests/shared/test-database/scratch-database.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { dropDatabase, resetDatabase } from "@/cli/drudgery-db/shared/local-databases.ts";
import { applyMigrations } from "@/cli/shared/migrations.ts";
import { openPool } from "@/server/shared/db/client.ts";

const MIGRATIONS = join(ROOT, "drizzle");
const ADD_LURES = "20270102011152_add_lures";

/** The migrations before the one that adds lures, in a folder of their own. */
async function earlierMigrations(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "before-lures-"));
  const names = (await readdir(MIGRATIONS)).filter((name) => /^\d/u.test(name) && name < ADD_LURES);
  await Promise.all(
    names.map((name) => cp(join(MIGRATIONS, name), join(folder, name), { recursive: true })),
  );
  return folder;
}

test("current players get free lures for the monsters that they have fought", async () => {
  const database = scratchDatabase("lures");
  const folder = await earlierMigrations();
  try {
    await resetDatabase(database, folder);
    const pool = openPool(database.url);
    try {
      await pool.query(`
        insert into users (email) values
          ('host@example.test'), ('guest@example.test'), ('rested@example.test');
        insert into skirmishes (code, host_id, monster, started_at, ended_at, outcome)
        select fight.code, users.id, fight.monster, now(), fight.ended_at, fight.outcome
        from users, (values
          ('AAAA', 'gnome', now(), 'slaying'),
          ('BBBB', 'gnome', now(), 'fled'),
          ('CCCC', 'minotaur', null, null)
        ) as fight (code, monster, ended_at, outcome)
        where users.email = 'host@example.test';
        insert into skirmish_fighters (skirmish_id, user_id, joined_at, left_at)
        select skirmishes.id, users.id, now(), fighter.left_at
        from (values
          ('host', 'AAAA', now()),
          ('host', 'BBBB', now()),
          ('host', 'CCCC', null),
          ('guest', 'CCCC', now()),
          ('guest', 'CCCC', null)
        ) as fighter (name, code, left_at)
        join users on users.email = fighter.name || '@example.test'
        join skirmishes on skirmishes.code = fighter.code;
      `);

      await applyMigrations(database.url);

      const { rows } = await pool.query<Record<string, unknown>>(`
        select split_part(users.email, '@', 1) as name, lures.monster, lures.price
        from lures join users on users.id = lures.owner_id
        order by name, lures.monster
      `);

      expect(rows).toStrictEqual([
        { name: "guest", monster: "minotaur", price: 0 },
        { name: "host", monster: "gnome", price: 0 },
        { name: "host", monster: "minotaur", price: 0 },
      ]);

      await pool.query("delete from users where email = 'host@example.test'");

      const { rowCount } = await pool.query("select from lures");

      expect(rowCount).toBe(1);
    } finally {
      await pool.end();
    }
  } finally {
    await dropDatabase(database);
    await rm(folder, { recursive: true });
  }
});
