import { join } from "node:path";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import pg from "pg";
import { z } from "zod";
import { ROOT } from "#scripts/repository-root.mts";

const MIGRATIONS_FOLDER = join(ROOT, "drizzle");
const DATABASE_TIMEOUT_MS = 3000;
const LOCK_TIMEOUT_MS = 5000;
const UNDEFINED_TABLE = "42P01";

const APPLIED_MIGRATIONS = z.array(
  z.object({ hash: z.string(), timestamp: z.string().nullable() }),
);

type MigrationState = "current" | "pending" | "diverged";

// Both functions below set their time limit with SET LOCAL, which ends with
// the transaction. The address may be a connection pooler's, which refuses
// limits in the connection options, and would pass a session's limit on to
// the next client.

async function appliedMigrations(
  databaseUrl: string,
): Promise<z.infer<typeof APPLIED_MIGRATIONS>> {
  const client = new pg.Client({
    connectionString: databaseUrl,
    connectionTimeoutMillis: DATABASE_TIMEOUT_MS,
  });
  try {
    await client.connect();
    await client.query("BEGIN READ ONLY");
    await client.query(`SET LOCAL statement_timeout = ${DATABASE_TIMEOUT_MS}`);
    const { rows } = await client.query(
      "SELECT hash, created_at::text AS timestamp FROM drizzle.__drizzle_migrations ORDER BY created_at, id",
    );
    await client.query("COMMIT");
    return APPLIED_MIGRATIONS.parse(rows);
  } catch (error) {
    if (
      error instanceof Error &&
      "code" in error &&
      error.code === UNDEFINED_TABLE
    ) {
      return [];
    }
    throw error;
  } finally {
    await client.end();
  }
}

// A database is ready only when its journal matches the candidate's. Drizzle
// uses the latest timestamp to decide what to apply, so a gap or a changed
// timestamp in the applied history cannot be repaired by running migrate.
async function migrationState(
  databaseUrl: string,
  migrationsFolder = MIGRATIONS_FOLDER,
): Promise<MigrationState> {
  const expected = readMigrationFiles({ migrationsFolder });
  if (expected.length === 0) {
    throw new Error("The release migration journal is empty.");
  }
  let previous = 0;
  for (const { folderMillis } of expected) {
    if (!Number.isSafeInteger(folderMillis) || folderMillis <= previous) {
      throw new Error("The migration journal timestamps must increase.");
    }
    previous = folderMillis;
  }

  const applied = await appliedMigrations(databaseUrl);
  for (const [index, { hash, timestamp }] of applied.entries()) {
    const entry = expected[index];
    if (entry?.hash !== hash || String(entry.folderMillis) !== timestamp) {
      return "diverged";
    }
  }
  if (applied.length < expected.length) {
    return "pending";
  }
  return "current";
}

// Applies every pending migration, or none if one fails. A migration that
// waits longer than LOCK_TIMEOUT_MS for a lock fails, because every later query
// on the table would wait behind it. Its statements may take as long as they
// need, whatever limit the database role sets.
async function applyMigrations(
  databaseUrl: string,
  migrationsFolder = MIGRATIONS_FOLDER,
): Promise<void> {
  const client = new pg.Client({
    connectionString: databaseUrl,
    connectionTimeoutMillis: DATABASE_TIMEOUT_MS,
  });
  try {
    await client.connect();
    // Drizzle's own BEGIN joins this transaction, and its COMMIT or ROLLBACK
    // ends it.
    await client.query("BEGIN");
    await client.query(`SET LOCAL lock_timeout = ${LOCK_TIMEOUT_MS}`);
    await client.query("SET LOCAL statement_timeout = 0");
    await migrate(drizzle({ client }), { migrationsFolder });
  } finally {
    await client.end();
  }
}

export { applyMigrations, migrationState };
