import { basename } from "node:path";
import process from "node:process";
import type pg from "pg";
import { CommandError } from "@/cli/base/command-error.ts";
import { printNote } from "@/cli/base/output.ts";
import { ROOT } from "@/cli/base/repository-root.mts";
import type { LocalDatabase } from "./database-names.mts";
import { connectToServer } from "./local-databases.ts";

const CHECKOUT = basename(ROOT);
const LOCK_GROUP = 3494;

interface DatabaseHold {
  readonly release: () => Promise<void>;
}

class DatabaseInUseError extends CommandError {}

async function holderOf(client: pg.Client, { name }: LocalDatabase): Promise<string> {
  const { rows } = await client.query<{ holder: string }>(
    `SELECT activity.application_name AS holder
     FROM pg_locks AS locks JOIN pg_stat_activity AS activity USING (pid)
     WHERE locks.locktype = 'advisory' AND locks.granted
       AND locks.classid::bigint = $1
       AND locks.objid = hashtext($2)::bit(32)::bigint::oid`,
    [LOCK_GROUP, name],
  );
  return rows.at(0)?.holder ?? "a run that has just stopped";
}

async function holdDatabase(
  database: LocalDatabase,
  pid: number = process.pid,
): Promise<DatabaseHold> {
  const client = await connectToServer(database, `PID ${pid} in ${CHECKOUT}`);
  try {
    const { rows } = await client.query<{ held: boolean }>(
      "SELECT pg_try_advisory_lock($1, hashtext($2)) AS held",
      [LOCK_GROUP, database.name],
    );
    if (rows.at(0)?.held !== true) {
      throw new DatabaseInUseError(
        `Another run is using the measuring database ${database.name}: ${await holderOf(client, database)}. Only one run at a time can use it. Retry after that run stops.`,
      );
    }
  } catch (error) {
    await client.end();
    throw error;
  }
  client.on("error", () => {
    printNote(
      `The connection that holds ${database.name} for this run was lost, so another run can reset the database now.`,
    );
  });
  return {
    release: async (): Promise<void> => {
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
