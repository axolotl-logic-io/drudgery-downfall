// Database connections for the app and Node scripts. Every database, local or
// hosted Neon, is reached with node-postgres over TCP, so the app runs on the
// same driver its tests do. Hosted Neon is reached through its pooler URL,
// which shares a few Postgres connections among every function instance.
import { attachDatabasePool } from "@vercel/functions";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type {
  PgDatabase,
  PgQueryResultHKT,
  PgTransactionConfig,
} from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { readDatabaseUrl } from "#src/server/shared/env.ts";
import { logFailure } from "#src/server/shared/errors/error-log.ts";

interface QueryRows<Row> {
  rows: Row[];
}

// The result fields callers share; driver metadata stays here.
interface QueryResult extends PgQueryResultHKT {
  type: QueryRows<this["row"]>;
}
type Database = PgDatabase<QueryResult>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

// How long a request waits for a connection, and a transaction's statement for
// its locks and its answer. A request can meet both and still answer within
// the 60 seconds that Vercel gives it (vercel.json).
const WAIT_LIMIT_MS = 20_000;

let database: Database | undefined;
let appPool: Pool | undefined;

// Created on first use so builds need no database. The pool is reused across
// requests and lets Node exit when its connections are idle. On Vercel,
// attachDatabasePool keeps a suspended instance alive just long enough to
// close its idle connections; elsewhere it does nothing.
function getPool(): Pool {
  if (appPool === undefined) {
    appPool = new Pool({
      connectionString: readDatabaseUrl(),
      allowExitOnIdle: true,
      connectionTimeoutMillis: WAIT_LIMIT_MS,
    });
    appPool.on("error", logIdleConnectionError);
    attachDatabasePool(appPool);
  }
  return appPool;
}

// The app's database, on its pool.
function getDb(): Database {
  database ??= drizzle({ client: getPool() });
  return database;
}

// An idle client's failure is emitted outside any query. pg removes that
// client and replaces it on demand; report the failure without crashing Node.
function logIdleConnectionError(error: Error): void {
  logFailure(
    "app-error",
    "database-unreachable",
    "idle database connection",
    error,
  );
}

// Releases the cached connections before shutting down or changing databases.
async function closeDb(): Promise<void> {
  const pool = appPool;
  database = undefined;
  appPool = undefined;
  await pool?.end();
}

// A pool a script or test owns, apart from the app's. Close it with end().
function openPool(databaseUrl: string): Pool {
  return new Pool({ connectionString: databaseUrl });
}

// Commits on success and rolls back on failure, on one checked-out
// connection of the app's pool. Its statements' limit is local to it, because
// the pooler gives the same Postgres connection to other transactions.
function inTransaction<T>(
  work: (tx: Transaction) => Promise<T>,
  config?: PgTransactionConfig,
): Promise<T> {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql.raw(`set local statement_timeout = ${WAIT_LIMIT_MS}`));
    return await work(tx);
  }, config);
}

export type { Database, Transaction };
export { closeDb, getDb, getPool, inTransaction, openPool };
