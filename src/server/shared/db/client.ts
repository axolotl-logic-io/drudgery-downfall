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
import { printFailure } from "#src/server/shared/errors/print-failure.ts";

interface QueryRows<Row> {
  rows: Row[];
}

interface QueryResult extends PgQueryResultHKT {
  type: QueryRows<this["row"]>;
}
type Database = PgDatabase<QueryResult>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

// A request can wait this long twice within Vercel's 60 seconds (vercel.json).
const WAIT_LIMIT_MS = 20_000;

let database: Database | undefined;
let appPool: Pool | undefined;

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

function getDb(): Database {
  database ??= drizzle({ client: getPool() });
  return database;
}

function logIdleConnectionError(error: Error): void {
  printFailure(
    "app-error",
    "database-unreachable",
    "idle database connection",
    error,
  );
}

async function closeDb(): Promise<void> {
  const pool = appPool;
  database = undefined;
  appPool = undefined;
  await pool?.end();
}

function openPool(databaseUrl: string): Pool {
  return new Pool({ connectionString: databaseUrl });
}

// The limit is local, because the pooler gives the connection to other
// transactions.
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
