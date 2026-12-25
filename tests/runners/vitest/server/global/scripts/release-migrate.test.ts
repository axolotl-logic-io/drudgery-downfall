import { copyFile, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import pg from "pg";
import { describe, expect, test, vi } from "vitest";
import { scratchDatabase } from "#scripts/db/database-names.ts";
import { dropDatabase, resetDatabase } from "#scripts/db/local-databases.ts";
import { applyMigrations, migrationState } from "#scripts/db/migrations.ts";
import { ROOT } from "#scripts/repository-root.mts";
import { matching } from "#tests/runners/vitest/shared/matchers.mts";
import {
  parseWorkflow,
  stepOf,
  textAt,
} from "#tests/runners/vitest/shared/release-config-test-kit.ts";
import {
  type SubprocessResult,
  subprocesses,
} from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import {
  ensureScratchDirectory,
  scratchDirectory,
} from "#tests/shared/scratch-directory.mts";
import { openPool } from "@/server/shared/db/client.ts";

const UNKNOWN_HISTORY = /could not verify the applied migration history/u;
const LOCK_NOT_AVAILABLE = "55P03";
const MIGRATION_FAILURE = /Applying the pending migrations failed/u;

async function releaseStep(id: string): Promise<string> {
  const workflow = parseWorkflow(
    await readFile(join(ROOT, ".github/workflows/release.yml"), "utf8"),
  );
  const step = stepOf(workflow, "release", "id", id);
  return textAt(step, "run");
}

async function writeMigrations(
  folder: string,
  shouldIncludePending: boolean,
): Promise<void> {
  ensureScratchDirectory(join(folder, "meta"));
  const entries = [{ tag: "0000_notes", when: 1, breakpoints: true }];
  await writeFile(
    join(folder, "0000_notes.sql"),
    "create table release_notes (body text not null)",
  );
  if (shouldIncludePending) {
    entries.push({ tag: "0001_nonempty", when: 2, breakpoints: true });
    await writeFile(
      join(folder, "0001_nonempty.sql"),
      "alter table release_notes add constraint release_notes_nonempty check (body <> '')",
    );
  }
  await writeFile(
    join(folder, "meta", "_journal.json"),
    JSON.stringify({ entries }),
  );
}

describe("the release's migration step", () => {
  test("a release can retry a failed migration and verify the applied history", async ({
    signal,
  }) => {
    const subprocess = subprocesses();
    const migrate = await releaseStep("migrate");
    const root = scratchDirectory("pb-release");
    const database = scratchDatabase("release_retry");
    const pool = openPool(database.url);
    try {
      const migrations = join(root, "drizzle");
      await writeMigrations(migrations, false);
      await symlink(join(ROOT, "scripts"), join(root, "scripts"));
      await copyFile(join(ROOT, "mise.toml"), join(root, "mise.toml"));

      function runMigration(
        databaseUrl = database.url,
        canFail = false,
      ): Promise<SubprocessResult> {
        return subprocess.run("bash", ["-c", migrate], {
          cwd: root,
          allowFailure: canFail,
          env: {
            ...process.env,
            DATABASE_URL: databaseUrl,
            MISE_TRUSTED_CONFIG_PATHS: root,
          },
          signal,
        });
      }

      await resetDatabase(database, migrations);
      await pool.query("insert into release_notes values ('')");
      await writeMigrations(migrations, true);

      const failed = await runMigration(database.url, true);

      expect(failed).toMatchObject({
        status: 1,
        stderr: matching.stringMatching(MIGRATION_FAILURE),
      });
      // PostgreSQL's code and constraint, without the statement.
      expect(failed.stderr).toContain("23514");
      expect(failed.stderr).toContain("release_notes_nonempty");
      expect(failed.stderr).not.toContain("alter table");
      await expect(migrationState(database.url, migrations)).resolves.toBe(
        "pending",
      );

      const unavailable = scratchDatabase("release_absent");

      await expect(runMigration(unavailable.url, true)).resolves.toMatchObject({
        status: 1,
        stderr: matching.stringMatching(UNKNOWN_HISTORY),
      });

      await pool.query("update release_notes set body = 'kept'");
      await runMigration();

      await expect(
        pool.query("insert into release_notes values ('')"),
      ).rejects.toMatchObject({
        code: "23514",
        constraint: "release_notes_nonempty",
      });
      await expect(migrationState(database.url, migrations)).resolves.toBe(
        "current",
      );
      expect(
        (await pool.query("select body from release_notes")).rows,
      ).toStrictEqual([{ body: "kept" }]);

      // Once applied, the same release has nothing to migrate.
      await expect(runMigration()).resolves.toMatchObject({
        stdout: matching.stringContaining("already applied"),
      });
    } finally {
      await pool.end();
      await Promise.all([
        dropDatabase(database),
        rm(root, { recursive: true, force: true }),
      ]);
    }
  });

  test("a migration stops waiting for a lock, and leaves no limit on its connection", async () => {
    const root = scratchDirectory("pb-release-lock");
    const database = scratchDatabase("release_lock");
    const pool = openPool(database.url);
    const limits: unknown[] = [];
    try {
      const migrations = join(root, "drizzle");
      await writeMigrations(migrations, false);
      await resetDatabase(database, migrations);
      await writeMigrations(migrations, true);

      const reader = await pool.connect();
      try {
        await reader.query("begin");
        await reader.query("select body from release_notes");
        // Reads the limits that a pooler would pass on with the connection.
        const end: (this: pg.Client) => Promise<void> = pg.Client.prototype.end;
        const ending = vi.spyOn(pg.Client.prototype, "end");
        ending.mockImplementation(async function readLimits(this: pg.Client) {
          const { rows } = await this.query(
            "select current_setting('lock_timeout') as lock, current_setting('statement_timeout') as statement",
          );
          limits.push(...rows);
          await end.call(this);
        });
        try {
          await expect(
            applyMigrations(database.url, migrations),
          ).rejects.toMatchObject({ cause: { code: LOCK_NOT_AVAILABLE } });
          await expect(migrationState(database.url, migrations)).resolves.toBe(
            "pending",
          );
        } finally {
          ending.mockRestore();
        }

        expect(limits).toStrictEqual([
          { lock: "0", statement: "0" },
          { lock: "0", statement: "0" },
        ]);

        await reader.query("rollback");
      } finally {
        reader.release();
      }
      await applyMigrations(database.url, migrations);

      await expect(migrationState(database.url, migrations)).resolves.toBe(
        "current",
      );
    } finally {
      await pool.end();
      await Promise.all([
        dropDatabase(database),
        rm(root, { recursive: true, force: true }),
      ]);
    }
  });
});
