import { copyFile, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { scratchDatabase } from "../../../../apps/web/scripts/db/database-names.ts";
import {
  dropDatabase,
  resetDatabase,
} from "../../../../apps/web/scripts/db/local-databases.ts";
import { migrationState } from "../../../../apps/web/scripts/db/migrations.ts";
import { openPool } from "../../../../apps/web/src/server/shared/db/client.ts";
import { matching } from "../../../../apps/web/tests/runners/vitest/shared/matchers.mts";
import {
  type SubprocessResult,
  subprocesses,
} from "../../../../apps/web/tests/runners/vitest/shared/subprocess-test-kit.mts";
import {
  ensureScratchDirectory,
  scratchDirectory,
} from "../../../../apps/web/tests/shared/scratch-directory.mts";
import {
  parseWorkflow,
  stepOf,
  textAt,
} from "../shared/release-config-test-kit.ts";

const ROOT = fileURLToPath(new URL("../../../../", import.meta.url));
const ISOLATION_MESSAGE = /Isolate production database access/u;
const UNKNOWN_HISTORY = /could not verify the applied migration history/u;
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
      const web = join(root, "apps/web");
      const migrations = join(web, "drizzle");
      await writeMigrations(migrations, false);
      await symlink(join(ROOT, "apps/web/scripts"), join(web, "scripts"));
      await copyFile(join(ROOT, "mise.toml"), join(root, "mise.toml"));
      await copyFile(join(ROOT, "apps/web/mise.toml"), join(web, "mise.toml"));

      function runMigration(
        isolated = "true",
        databaseUrl = database.url,
        canFail = false,
      ): Promise<SubprocessResult> {
        return subprocess.run("bash", ["-c", migrate], {
          cwd: web,
          allowFailure: canFail,
          env: {
            ...process.env,
            DATABASE_URL: databaseUrl,
            MISE_TRUSTED_CONFIG_PATHS: root,
            PRODUCTION_DATABASE_ISOLATED: isolated,
          },
          signal,
        });
      }

      await resetDatabase(database, migrations);
      await pool.query("insert into release_notes values ('')");
      await writeMigrations(migrations, true);

      await expect(
        runMigration("true", database.url, true),
      ).resolves.toMatchObject({
        status: 1,
        stderr: matching.stringMatching(MIGRATION_FAILURE),
      });
      await expect(migrationState(database.url, migrations)).resolves.toBe(
        "pending",
      );

      const unavailable = scratchDatabase("release_absent");

      await expect(
        runMigration("true", unavailable.url, true),
      ).resolves.toMatchObject({
        status: 1,
        stderr: matching.stringMatching(UNKNOWN_HISTORY),
      });
      await expect(
        runMigration("false", database.url, true),
      ).resolves.toMatchObject({
        status: 1,
        stderr: matching.stringMatching(ISOLATION_MESSAGE),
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

      // Once applied, the same release requires no migration permission.
      await expect(runMigration("false")).resolves.toMatchObject({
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
});
