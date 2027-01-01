import { describe, expect, test } from "vitest";
import { scratchDatabase } from "#tests/shared/test-database/scratch-database.ts";
import { prepareDatabase } from "@/cli/drudgery-db/features/databases/migrate.ts";
import { dropDatabase, resetDatabase } from "@/cli/drudgery-db/shared/local-databases.ts";
import { migrationState } from "@/cli/shared/migrations.ts";
import { openPool } from "@/server/shared/db/client.ts";

describe("database migrate", () => {
  test.for([
    {
      name: "resets a worktree's own database",
      owner: { checkout: "/worktree" },
      outcome: "reset",
      stateAfter: "current",
    },
    {
      name: "refuses to empty a database that no worktree owns",
      owner: undefined,
      outcome: "refused",
      stateAfter: "diverged",
    },
  ])(
    "after a migration changed its journal timestamp, preparing $name",
    async ({ owner, outcome, stateAfter }) => {
      const { name, url } = scratchDatabase("renumbered");
      const database = { name, url, ...owner };
      try {
        await resetDatabase(database);
        const pool = openPool(database.url);
        try {
          const { rowCount } = await pool.query(`
          UPDATE drizzle.__drizzle_migrations SET created_at = created_at - 1
          WHERE created_at = (SELECT max(created_at) FROM drizzle.__drizzle_migrations)
        `);

          expect(rowCount).toBe(1);
        } finally {
          await pool.end();
        }

        await expect(migrationState(database.url)).resolves.toBe("diverged");
        await expect(prepareDatabase(database)).resolves.toBe(outcome);
        await expect(migrationState(database.url)).resolves.toBe(stateAfter);
      } finally {
        await dropDatabase(database);
      }
    },
  );
});
