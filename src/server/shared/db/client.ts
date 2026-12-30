import { attachDatabasePool } from "@vercel/functions";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import type { PgDatabase, PgQueryResultHKT, PgTransactionConfig } from "drizzle-orm/pg-core";
import { Pool } from "pg";
import { readDatabaseUrl } from "@/server/shared/env.ts";
import { printFailure } from "@/server/shared/errors/print-failure.ts";

interface QueryRows<Row> {
  rows: Row[];
}

interface QueryResult extends PgQueryResultHKT {
  type: QueryRows<this["row"]>;
}
type Database = PgDatabase<QueryResult>;
type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

interface TransactionOptions extends PgTransactionConfig {
  readonly limitMs?: number;
}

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

// Drizzle keeps a pool's connection forever when "begin" fails, so this takes
// and gives back the connection itself.
function openDatabase(pool: Pool): Database {
  const opened: Database = drizzle({ client: pool });
  opened.transaction = async <T>(
    work: (tx: Transaction) => Promise<T>,
    config?: PgTransactionConfig,
  ): Promise<T> => {
    const client = await pool.connect();
    try {
      const connection: Database = drizzle({ client });
      return await connection.transaction(work, config);
    } finally {
      client.release();
    }
  };
  return opened;
}

function getDb(): Database {
  database ??= openDatabase(getPool());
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
