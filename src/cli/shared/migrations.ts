import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { sql } from "drizzle-orm";
import { type MigrationMeta, readMigrationFiles } from "drizzle-orm/migrator";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/pg-core/async/session";
import pg from "pg";
import { z } from "zod";
import { ROOT } from "@/cli/base/repository-root.mts";

const MIGRATIONS_FOLDER = join(ROOT, "drizzle");
// The hosted database can be slow to accept its first connection after a quiet
// time.
const CONNECTION_TIMEOUT_MS = 30_000;
const HISTORY_TIMEOUT_MS = 3000;
const LOCK_TIMEOUT_MS = 5000;

// Squashing the migrations into one writes this file beside that one. It
// identifies the migrations that the one stands for.
const REPLACED_FILE = "replaced.json";
const REPLACED = z.object({ digest: z.string() });

// Before Drizzle 1.0, an applied migration had no name.
const APPLIED_MIGRATIONS = z.array(z.object({ hash: z.string(), name: z.string().nullable() }));

type Transaction = Parameters<Parameters<NodePgDatabase["transaction"]>[0]>[0];
type MigrationState = "current" | "pending" | "diverged";
type AppliedMigrations = z.infer<typeof APPLIED_MIGRATIONS>;

/** Identifies a set of migrations, in any order. */
function digestOf(migrations: readonly { readonly hash: string }[]): string {
  const hashes = migrations.map(({ hash }) => hash).sort();
  return createHash("sha256").update(hashes.join("\n")).digest("hex");
}

/** The migration that stands for exactly the applied ones, if there is one. */
function replacementFor(
  applied: AppliedMigrations,
  [first]: readonly MigrationMeta[],
  migrationsFolder: string,
): MigrationMeta | undefined {
  const file = join(migrationsFolder, first?.name ?? "", REPLACED_FILE);
  if (first === undefined || !existsSync(file)) {
    return undefined;
  }
  const { digest } = REPLACED.parse(JSON.parse(readFileSync(file, "utf8")));
  return digest === digestOf(applied) ? first : undefined;
}

async function appliedMigrations(tx: Transaction): Promise<AppliedMigrations> {
  const { rows: found } = await tx.execute<Record<string, unknown>>(
    sql`select from pg_tables where schemaname = 'drizzle' and tablename = '__drizzle_migrations'`,
  );
  if (found.length === 0) {
    return [];
  }
  const { rows } = await tx.execute<Record<string, unknown>>(
    sql`select hash, to_jsonb(applied) ->> 'name' as name from drizzle.__drizzle_migrations applied`,
  );
  return APPLIED_MIGRATIONS.parse(rows);
}

// The limit ends with the transaction. A connection pooler would pass a session's
// limit to the next client.
async function limitTransaction(
  tx: Transaction,
  name: "lock_timeout" | "statement_timeout",
  limitMs: number,
): Promise<void> {
  await tx.execute(sql`select set_config(${name}, ${String(limitMs)}, true)`);
}

async function inMigrationTransaction<T>(
  databaseUrl: string,
  work: (tx: Transaction) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({
    connectionString: databaseUrl,
    connectionTimeoutMillis: CONNECTION_TIMEOUT_MS,
  });
  try {
    await client.connect();
    return await drizzle({ client }).transaction(work);
  } finally {
    await client.end();
  }
}

/** Compares a database's applied migrations with those in the folder. */
async function migrationState(
  databaseUrl: string,
  migrationsFolder = MIGRATIONS_FOLDER,
): Promise<MigrationState> {
  const migrations = readMigrationFiles({ migrationsFolder });
  if (migrations.length === 0) {
    throw new Error(`${migrationsFolder} has no migrations.`);
  }
  const applied = await inMigrationTransaction(databaseUrl, async (tx) => {
    await limitTransaction(tx, "statement_timeout", HISTORY_TIMEOUT_MS);
    return await appliedMigrations(tx);
  });
  if (replacementFor(applied, migrations, migrationsFolder) !== undefined) {
    return "pending";
  }
  const hashes = new Map(migrations.map(({ name, hash }) => [name, hash]));
  if (applied.some(({ name, hash }) => name === null || hashes.get(name) !== hash)) {
    return "diverged";
  }
  return applied.length < migrations.length ? "pending" : "current";
}

/** Records that the database has one migration, in place of those it stands for. */
async function replaceHistory(
  tx: Transaction,
  { hash, folderMillis, name }: MigrationMeta,
): Promise<void> {
  await tx.execute(sql`delete from drizzle.__drizzle_migrations`);
  // The columns that Drizzle 1.0 added.
  await tx.execute(sql`alter table drizzle.__drizzle_migrations
    add column if not exists name text,
    add column if not exists applied_at timestamp with time zone default now()`);
  await tx.execute(sql`insert into drizzle.__drizzle_migrations (hash, created_at, name)
    values (${hash}, ${folderMillis}, ${name})`);
}

/** Applies the pending migrations, all or none. */
async function applyMigrations(
  databaseUrl: string,
  migrationsFolder = MIGRATIONS_FOLDER,
): Promise<void> {
  const migrations = readMigrationFiles({ migrationsFolder });
  await inMigrationTransaction(databaseUrl, async (tx) => {
    await limitTransaction(tx, "lock_timeout", LOCK_TIMEOUT_MS);
    await limitTransaction(tx, "statement_timeout", 0);
    const replacement = replacementFor(await appliedMigrations(tx), migrations, migrationsFolder);
    if (replacement !== undefined) {
      await replaceHistory(tx, replacement);
    }
    await migrate(migrations, tx, { migrationsFolder });
  });
}

export type { MigrationState };
export { applyMigrations, digestOf, migrationState, REPLACED_FILE };
