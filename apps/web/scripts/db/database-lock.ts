// Keeps two test runs from using one test database at once. Every checkout
// on this machine shares pb_server and pb_system, and a run starts by
// dropping its database, so a second run would break the first.
//
// The lock is a PostgreSQL advisory lock on the shared test server, held by
// one open connection. PostgreSQL releases it when that connection ends, so a
// run that crashes or is killed never leaves it behind.
//
// Only scripts that take the lock respect it. psql, and a checkout on a
// commit without this file, can still drop a database that a run is using.
import { basename, dirname, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import type pg from "pg";
import type { LocalDatabase } from "./database-names.ts";
import { connectToServer } from "./local-databases.ts";

const CHECKOUT = basename(
  resolve(dirname(fileURLToPath(import.meta.url)), "../../../.."),
);
// The first half of each lock's key. The other half is made from the
// database's name.
const LOCK_GROUP = 3494;

interface DatabaseHold {
  readonly release: () => Promise<void>;
}

// Another run holds the database. Its message holds no credentials, so
// callers may print it.
class DatabaseInUseError extends Error {
  override name = "DatabaseInUseError";
}

// The run that holds the database, as holdDatabase named its connection.
async function holderOf(
  client: pg.Client,
  { name }: LocalDatabase,
): Promise<string> {
  const { rows } = await client.query<{ holder: string }>(
    `SELECT activity.application_name AS holder
     FROM pg_locks AS locks JOIN pg_stat_activity AS activity USING (pid)
     WHERE locks.locktype = 'advisory' AND locks.granted
       AND locks.classid::bigint = $1
       AND locks.objid = hashtext($2)::bit(32)::bigint::oid`,
    [LOCK_GROUP, name],
  );
  // The holder may have stopped since it refused this run.
  return rows.at(0)?.holder ?? "a run that has just stopped";
}

// Takes the database for the run that process pid leads, until release or the
// end of this process. Throws DatabaseInUseError at once, without waiting,
// when another run has it. A run takes its database once: its own tests make
// and drop scratch databases beside it without taking the lock again.
async function holdDatabase(
  database: LocalDatabase,
  pid: number = process.pid,
): Promise<DatabaseHold> {
  // PostgreSQL keeps the first 63 bytes, so the PID comes first.
  const client = await connectToServer(database, `PID ${pid} in ${CHECKOUT}`);
  try {
    const { rows } = await client.query<{ held: boolean }>(
      "SELECT pg_try_advisory_lock($1, hashtext($2)) AS held",
      [LOCK_GROUP, database.name],
    );
    if (rows.at(0)?.held !== true) {
      throw new DatabaseInUseError(
        `Another run is using the test database ${database.name}: ${await holderOf(client, database)}. Every checkout shares this database. Retry after that run stops.`,
      );
    }
  } catch (error) {
    await client.end();
    throw error;
  }
  client.on("error", () => {
    console.error(
      `The connection that holds ${database.name} for this run was lost, so another run can reset the database now.`,
    );
  });
  return {
    release: async (): Promise<void> => {
      // Ending the connection alone would release the lock a little later,
      // and refuse a run that starts right after this one.
      try {
        await client.query("SELECT pg_advisory_unlock($1, hashtext($2))", [
          LOCK_GROUP,
          database.name,
        ]);
      } finally {
        await client.end();
      }
    },
  };
}

export type { DatabaseHold };
export { DatabaseInUseError, holdDatabase };
