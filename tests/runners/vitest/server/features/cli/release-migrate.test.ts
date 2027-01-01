import { readFile, rm, symlink, writeFile } from "node:fs/promises";
import { connect, createServer, type Server } from "node:net";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as sleep } from "node:timers/promises";
import { readMigrationFiles } from "drizzle-orm/migrator";
import pg from "pg";
import { describe, expect, test, vi } from "vitest";
import {
  parseWorkflow,
  stepOf,
  textAt,
} from "#tests/runners/vitest/shared/release-config-test-kit.ts";
import {
  type SubprocessResult,
  subprocesses,
} from "#tests/runners/vitest/shared/subprocess-test-kit.mts";
import { ensureScratchDirectory, scratchDirectory } from "#tests/shared/scratch-directory.mts";
import { scratchDatabase } from "#tests/shared/test-database/scratch-database.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { dropDatabase, resetDatabase } from "@/cli/drudgery-db/shared/local-databases.ts";
import {
  applyMigrations,
  digestOf,
  migrationState,
  REPLACED_FILE,
} from "@/cli/shared/migrations.ts";
import { openPool } from "@/server/shared/db/client.ts";

const UNKNOWN_HISTORY = /could not verify the applied migration history/u;
const LOCK_NOT_AVAILABLE = "55P03";
const SLOW_CONNECTION_MS = 4000;
const MIGRATION_FAILURE = /Applying the pending migrations failed/u;

async function releaseStep(id: string): Promise<string> {
  const workflow = parseWorkflow(
    await readFile(join(ROOT, ".github/workflows/release.yml"), "utf8"),
  );
  const step = stepOf(workflow, "release", "id", id);
  return textAt(step, "run");
}

const NOTES = {
  name: "20260101000000_notes",
  sql: "create table release_notes (body text not null)",
};
const NONEMPTY = {
  name: "20260102000000_nonempty",
  sql: "alter table release_notes add constraint release_notes_nonempty check (body <> '')",
};

async function writeMigrations(
  folder: string,
  migrations: readonly { readonly name: string; readonly sql: string }[],
): Promise<void> {
  await rm(folder, { recursive: true, force: true });
  await Promise.all(
    migrations.map(async ({ name, sql }) => {
      ensureScratchDirectory(join(folder, name));
      await writeFile(join(folder, name, "migration.sql"), sql);
    }),
  );
}

/** Stands in front of a database, and makes each new connection wait. */
async function slowServer(databaseUrl: string): Promise<{ server: Server; url: string }> {
  const target = new URL(databaseUrl);
  const server = createServer(async (client) => {
    client.on("error", () => client.destroy());
    await sleep(SLOW_CONNECTION_MS);
    const database = connect(Number(target.port), target.hostname);
    database.on("error", () => client.destroy());
    client.pipe(database).pipe(client);
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("The slow server has no port.");
  }
  const url = new URL(databaseUrl);
  url.hostname = address.address;
  url.port = String(address.port);
  return { server, url: url.href };
}

describe("the release's migration step", () => {
  test("a database that is slow to accept a connection still gives its history", async () => {
    const root = scratchDirectory("pb-release-slow");
    const database = scratchDatabase("release_slow");
    const { server, url } = await slowServer(database.url);
    try {
      const migrations = join(root, "drizzle");
      await writeMigrations(migrations, [NOTES]);
      await resetDatabase(database, migrations);

      await expect(migrationState(url, migrations)).resolves.toBe("current");
    } finally {
      server.close();
      await Promise.all([dropDatabase(database), rm(root, { recursive: true, force: true })]);
    }
  });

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
      await writeMigrations(migrations, [NOTES]);
      await symlink(join(ROOT, "node_modules"), join(root, "node_modules"));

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
          },
          signal,
        });
      }

      await resetDatabase(database, migrations);
      await pool.query("insert into release_notes values ('')");
      await writeMigrations(migrations, [NOTES, NONEMPTY]);

      const failed = await runMigration(database.url, true);

      expect(failed).toMatchObject({
        status: 1,
        stderr: expect.stringMatching(MIGRATION_FAILURE),
      });
      expect(failed.stderr).toContain("23514");
      expect(failed.stderr).toContain("release_notes_nonempty");
      expect(failed.stderr).not.toContain("alter table");
      await expect(migrationState(database.url, migrations)).resolves.toBe("pending");

      const unavailable = scratchDatabase("release_absent");

      await expect(runMigration(unavailable.url, true)).resolves.toMatchObject({
        status: 1,
        stderr: expect.stringMatching(UNKNOWN_HISTORY),
      });

      const refused = await runMigration("postgres://someone:secret@127.0.0.1:1/absent", true);

      expect(refused).toMatchObject({
        status: 1,
        stderr: expect.stringMatching(UNKNOWN_HISTORY),
      });
      expect(refused.stderr).toContain("ECONNREFUSED");
      expect(refused.stderr).not.toContain("127.0.0.1");

      await pool.query("update release_notes set body = 'kept'");
      await runMigration();

      await expect(pool.query("insert into release_notes values ('')")).rejects.toMatchObject({
        code: "23514",
        constraint: "release_notes_nonempty",
      });
      await expect(migrationState(database.url, migrations)).resolves.toBe("current");
      expect((await pool.query("select body from release_notes")).rows).toStrictEqual([
        { body: "kept" },
      ]);

      await expect(runMigration()).resolves.toMatchObject({
        stdout: expect.stringContaining("already applied"),
      });
    } finally {
      await pool.end();
      await Promise.all([dropDatabase(database), rm(root, { recursive: true, force: true })]);
    }
  });

  test("a migration stops waiting for a lock, and leaves no limit on its connection", async () => {
    const root = scratchDirectory("pb-release-lock");
    const database = scratchDatabase("release_lock");
    const pool = openPool(database.url);
    const limits: unknown[] = [];
    try {
      const migrations = join(root, "drizzle");
      await writeMigrations(migrations, [NOTES]);
      await resetDatabase(database, migrations);
      await writeMigrations(migrations, [NOTES, NONEMPTY]);

      const reader = await pool.connect();
      try {
        await reader.query("begin");
        await reader.query("select body from release_notes");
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
          await expect(applyMigrations(database.url, migrations)).rejects.toMatchObject({
            cause: { code: LOCK_NOT_AVAILABLE },
          });
          await expect(migrationState(database.url, migrations)).resolves.toBe("pending");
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

      await expect(migrationState(database.url, migrations)).resolves.toBe("current");
    } finally {
      await pool.end();
      await Promise.all([dropDatabase(database), rm(root, { recursive: true, force: true })]);
    }
  });

  test.for([
    { name: "has all of them keeps its rows", missing: 0, before: "pending", after: "current" },
    { name: "lacks one is left alone", missing: 1, before: "diverged", after: "diverged" },
  ])(
    "once one migration replaces the others, a database that $name",
    async ({ missing, before, after }) => {
      const root = scratchDirectory("pb-release-squash");
      const database = scratchDatabase(`release_squash_${missing}`);
      const pool = openPool(database.url);
      try {
        const migrations = join(root, "drizzle");
        await writeMigrations(migrations, [NOTES, NONEMPTY]);
        const digest = digestOf(readMigrationFiles({ migrationsFolder: migrations }));
        await resetDatabase(database, migrations);
        await pool.query("insert into release_notes values ('kept')");
        await pool.query(
          "delete from drizzle.__drizzle_migrations where id > (select max(id) - $1 from drizzle.__drizzle_migrations)",
          [missing],
        );
        // Drizzle added these columns in 1.0, and production's history is older.
        await pool.query(
          "alter table drizzle.__drizzle_migrations drop column name, drop column applied_at",
        );

        const baseline = { name: "20260103000000_baseline", sql: `${NOTES.sql};${NONEMPTY.sql}` };
        const added = { name: "20260104000000_added", sql: "create table release_added ()" };
        await writeMigrations(migrations, [baseline, added]);
        await writeFile(join(migrations, baseline.name, REPLACED_FILE), JSON.stringify({ digest }));

        await expect(migrationState(database.url, migrations)).resolves.toBe(before);
        const applied = applyMigrations(database.url, migrations);
        await (missing === 0
          ? expect(applied).resolves.toBeUndefined()
          : expect(applied).rejects.toThrow("do not match any local migration"));

        await expect(migrationState(database.url, migrations)).resolves.toBe(after);
        expect((await pool.query("select body from release_notes")).rows).toStrictEqual([
          { body: "kept" },
        ]);
      } finally {
        await pool.end();
        await Promise.all([dropDatabase(database), rm(root, { recursive: true, force: true })]);
      }
    },
  );
});
