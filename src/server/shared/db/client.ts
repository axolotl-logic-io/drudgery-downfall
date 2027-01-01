import { attachDatabasePool } from "@vercel/functions";
import { sql } from "drizzle-orm";
import { drizzle, type NodePgQueryResultHKT } from "drizzle-orm/node-postgres";
import { nodePgRawTextTypes } from "drizzle-orm/node-postgres/session";
import type { PgAsyncDatabase, PgTransactionConfig } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { readDatabaseUrl } from "@/server/shared/env.ts";
import { printFailure } from "@/server/shared/errors/print-failure.ts";

type Database = PgAsyncDatabase<NodePgQueryResultHKT>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

type TransactionOptions = PgTransactionConfig & { readonly limitMs?: number };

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
      // Gives a raw statement the same values as a query that Drizzle decodes.
      types: nodePgRawTextTypes,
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
  printFailure("app-error", "database-unreachable", "idle database connection", error);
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
  { limitMs = WAIT_LIMIT_MS, ...config }: TransactionOptions = {},
): Promise<T> {
  return getDb().transaction(async (tx) => {
    // react-doctor-disable-next-line react-doctor/raw-sql-injection-risk -- SET takes no parameters, and the limit is a number from our code
    await tx.execute(sql.raw(`set local statement_timeout = ${limitMs}`));
    return await work(tx);
  }, config);
}

export type { Database, Transaction };
export { closeDb, getDb, getPool, inTransaction, openPool };
