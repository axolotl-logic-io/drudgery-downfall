import { statSync } from "node:fs";
import pg from "pg";
import { CommandError } from "@/cli/base/command-error.ts";
import { applyMigrations } from "@/cli/shared/migrations.ts";
import { printFailure } from "@/server/shared/errors/print-failure.ts";
import {
  isLocalDatabaseName,
  isWorktreeDatabaseName,
  type LocalDatabase,
  SERVER_VERSION,
} from "./database-names.mts";

const MAINTENANCE_DATABASE = "postgres";
const OPERATION_TIMEOUT_MS = 30_000;

function checkedName({ name }: LocalDatabase): string {
  if (!isLocalDatabaseName(name)) {
    throw new Error(`"${name}" is not a local database name.`);
  }
  return name;
}

function urlOn(database: LocalDatabase, name: string): string {
  const url = new URL(database.url);
  url.pathname = `/${name}`;
  return url.href;
}

class WrongServerError extends CommandError {}

/** Runs database work. If it fails, prints the cause and gives the advice. */
async function withAdvice<T>(
  advice: string,
  operation: string,
  work: () => Promise<T>,
): Promise<T> {
  try {
    return await work();
  } catch (error) {
    // The message of a CommandError already says what to do.
    if (error instanceof CommandError) {
      throw error;
    }
    printFailure("app-error", "failed", operation, error);
    throw new CommandError(advice, { cause: error });
  }
}

function pinnedVersionProblem({ url }: LocalDatabase, version: string): string | undefined {
  if (version === SERVER_VERSION) {
    return undefined;
  }
  return `The server on ${new URL(url).host} runs PostgreSQL ${version}, but the image that compose.yaml pins runs ${SERVER_VERSION}: some other server holds its port. Stop it, or free the port. Don't start a PostgreSQL server of your own in its place: the tests need the pinned image.`;
}

function isRefused(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ECONNREFUSED";
}

async function connectToServer(
  database: LocalDatabase,
  applicationName?: string,
): Promise<pg.Client> {
  const url = new URL(urlOn(database, MAINTENANCE_DATABASE));
  if (applicationName !== undefined) {
    url.searchParams.set("application_name", applicationName);
  }
  const client = new pg.Client({
    connectionString: url.href,
    connectionTimeoutMillis: OPERATION_TIMEOUT_MS,
  });
  try {
    await client.connect();
  } catch (error) {
    if (isRefused(error)) {
      throw new CommandError(
        `No database server is running on ${url.host}. Start Docker, then run docker compose up -d.`,
        { cause: error },
      );
    }
    throw error;
  }
  try {
    const { rows } = await client.query<{ version: string }>(
      "SELECT set_config('statement_timeout', $1, false), current_setting('server_version') AS version",
      [String(OPERATION_TIMEOUT_MS)],
    );
    const problem = pinnedVersionProblem(database, rows.at(0)?.version ?? "unknown");
    if (problem !== undefined) {
      throw new WrongServerError(problem);
    }
    return client;
  } catch (error) {
    await client.end();
    throw error;
  }
}

async function onServer<T>(
  database: LocalDatabase,
  work: (client: pg.Client) => Promise<T>,
): Promise<T> {
  const client = await connectToServer(database);
  try {
    return await work(client);
  } finally {
    await client.end();
  }
}

async function doesDatabaseExist(database: LocalDatabase): Promise<boolean> {
  return await onServer(database, async (client) => {
    const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [
      checkedName(database),
    ]);
    return rowCount === 1;
  });
}

async function migrateDatabase(database: LocalDatabase): Promise<void> {
  checkedName(database);
  await applyMigrations(database.url);
}

async function dropDatabase(database: LocalDatabase): Promise<void> {
  const name = checkedName(database);
  await onServer(database, async (client) => {
    await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  });
}

async function abandonedDatabases(database: LocalDatabase): Promise<LocalDatabase[]> {
  return await onServer(database, async (client) => {
    const { rows } = await client.query<{ name: string; checkout: string }>(
      `SELECT datname AS name, shobj_description(oid, 'pg_database') AS checkout
       FROM pg_database
       WHERE shobj_description(oid, 'pg_database') IS NOT NULL
       ORDER BY datname`,
    );
    return rows
      .filter(
        ({ name, checkout }) =>
          isWorktreeDatabaseName(name, checkout) &&
          statSync(checkout, { throwIfNoEntry: false }) === undefined,
      )
      .map(({ name, checkout }) => ({
        name,
        url: urlOn(database, name),
        checkout,
      }));
  });
}

async function resetDatabase(database: LocalDatabase, migrationsFolder?: string): Promise<void> {
  const name = checkedName(database);
  const { checkout } = database;
  await onServer(database, async (client) => {
    await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${name}`);
    if (checkout !== undefined) {
      await client.query(`COMMENT ON DATABASE ${name} IS ${client.escapeLiteral(checkout)}`);
    }
  });
  await applyMigrations(database.url, migrationsFolder);
}

export {
  abandonedDatabases,
  connectToServer,
  doesDatabaseExist,
  dropDatabase,
  migrateDatabase,
  pinnedVersionProblem,
  resetDatabase,
  WrongServerError,
  withAdvice,
};
