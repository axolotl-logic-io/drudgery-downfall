// The local databases: one for development on compose.dev-db.yml's server,
// and one for each test suite on compose.test-db.yml's in-memory server.
// Every checkout on a machine shares them.
//
// Node built-ins only: setup reads these names before npm ci. No
// import.meta either: Playwright loads its config as CommonJS.

// What a database is for. The development database keeps its data; the
// server and Playwright test databases are emptied before each run.
type DatabaseRole = "dev" | "server" | "playwright";

interface LocalDatabase {
  readonly name: string;
  readonly url: string;
}

// The local-only user and password both Compose servers use.
const SERVER_USER = "postgres";
const DEVELOPMENT_SERVER = "127.0.0.1:5434";
const TEST_SERVER = "127.0.0.1:5433";
// The PostgreSQL version of the image both Compose files pin, as
// server_version reports it. Change it with the images.
const SERVER_VERSION = "17.11";
const MAX_NAME_LENGTH = 63;
// The only names this module makes, so the only ones a reset may drop: a
// role's database, or a scratch database beside it.
const DATABASE_NAME = /^pb_(?:dev|server|playwright)(?:_[\da-z_]+)?$/u;

function databaseOn(server: string, name: string): LocalDatabase {
  const url = new URL(`postgres://${server}/${name}`);
  url.username = SERVER_USER;
  url.password = SERVER_USER;
  return { name, url: url.href };
}

// The database for role.
function localDatabase(role: DatabaseRole): LocalDatabase {
  let server = TEST_SERVER;
  if (role === "dev") {
    server = DEVELOPMENT_SERVER;
  }
  return databaseOn(server, `pb_${role}`);
}

// A database of one test's own beside the server test database, for a test
// that migrates or rebuilds a whole database.
function scratchDatabase(suffix: string): LocalDatabase {
  return databaseOn(TEST_SERVER, `${localDatabase("server").name}_${suffix}`);
}

// Whether name is one this module makes, and so safe to put in a statement.
function isLocalDatabaseName(name: string): boolean {
  return name.length <= MAX_NAME_LENGTH && DATABASE_NAME.test(name);
}

export type { DatabaseRole, LocalDatabase };
export { isLocalDatabaseName, localDatabase, SERVER_VERSION, scratchDatabase };
