// Making, migrating and dropping the local databases that
// database-names.ts names.
import { statSync } from "node:fs";
import pg from "pg";
import {
  isLocalDatabaseName,
  type LocalDatabase,
  SERVER_VERSION,
  worktreeDatabaseName,
} from "./database-names.ts";
import { applyMigrations } from "./migrations.ts";

// The database a client connects to while it makes or drops another.
const MAINTENANCE_DATABASE = "postgres";
// Bound an unavailable server or a stuck statement.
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

// A local server that isn't the pinned image of the Compose server on its
// port. Its message holds no credentials, so callers may print it.
class WrongServerError extends Error {
  override name = "WrongServerError";
}

// Why the database's server, which reports version, isn't the pinned image's,
// or undefined if it is.
function pinnedVersionProblem(
  { url }: LocalDatabase,
  version: string,
): string | undefined {
  if (version === SERVER_VERSION) {
    return undefined;
  }
  return `The server on ${new URL(url).host} runs PostgreSQL ${version}, but the image that the Compose files pin runs ${SERVER_VERSION}: some other server holds its port. Stop it, or free the port. Don't start a PostgreSQL server of your own in its place: the tests need the pinned image.`;
}

// Connects to the maintenance database of database's server, refusing a
// server that isn't the Compose image's version. The check rides on the
// statement-timeout query each connection makes anyway. The caller ends the
// connection. The server shows applicationName beside it.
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
  await client.connect();
  try {
    const { rows } = await client.query<{ version: string }>(
      "SELECT set_config('statement_timeout', $1, false), current_setting('server_version') AS version",
      [String(OPERATION_TIMEOUT_MS)],
    );
    const problem = pinnedVersionProblem(
      database,
      rows.at(0)?.version ?? "unknown",
    );
    if (problem !== undefined) {
      throw new WrongServerError(problem);
    }
    return client;
  } catch (error) {
    await client.end();
    throw error;
  }
}

// Runs work on the maintenance database of database's server.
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
    const { rowCount } = await client.query(
      "SELECT 1 FROM pg_database WHERE datname = $1",
      [checkedName(database)],
    );
    return rowCount === 1;
  });
}

// Applies the checkout's migrations that the database doesn't have yet.
async function migrateDatabase(database: LocalDatabase): Promise<void> {
  checkedName(database);
  await applyMigrations(database.url);
}

// Drops the database if it exists, closing its connections. Dropping one
// that is already gone does nothing.
async function dropDatabase(database: LocalDatabase): Promise<void> {
  const name = checkedName(database);
  await onServer(database, async (client) => {
    await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  });
}

// The development databases on database's server whose worktree is gone. A name
// that wasn't made from the saved path is never one: pb_dev, a test database
// or a database without a saved path.
async function abandonedDatabases(
  database: LocalDatabase,
): Promise<LocalDatabase[]> {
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
          name === worktreeDatabaseName(checkout) &&
          statSync(checkout, { throwIfNoEntry: false }) === undefined,
      )
      .map(({ name, checkout }) => ({
        name,
        url: urlOn(database, name),
        checkout,
      }));
  });
}

// Drops the database if it exists and makes it afresh, with the checkout's
// migrations and no rows. Saves a worktree's path as the database's comment,
// for abandonedDatabases.
async function resetDatabase(
  database: LocalDatabase,
  migrationsFolder?: string,
): Promise<void> {
  const name = checkedName(database);
  const { checkout } = database;
  await onServer(database, async (client) => {
    await client.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
    await client.query(`CREATE DATABASE ${name}`);
    if (checkout !== undefined) {
      await client.query(
        `COMMENT ON DATABASE ${name} IS ${client.escapeLiteral(checkout)}`,
      );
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
};
