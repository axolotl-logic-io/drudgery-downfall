// The local databases: one for each checkout's development on
// compose.dev-db.yml's server, and one for each test suite on
// compose.test-db.yml's in-memory server. Every checkout on a machine shares
// both servers and the test databases.
//
// Node built-ins only: setup reads these names before npm ci. No
// import.meta either: Playwright loads its config as CommonJS.
import { createHash } from "node:crypto";
import { realpathSync, statSync } from "node:fs";
import { basename, join } from "node:path";

// What a local database is for: a checkout's development, or a test suite. Each
// run of a suite empties its database first.
const DATABASE_ROLES = ["dev", "server", "playwright"] as const;
type DatabaseRole = (typeof DATABASE_ROLES)[number];

interface LocalDatabase {
  readonly name: string;
  readonly url: string;
  // The path of the worktree that a development database belongs to. The main
  // checkout's database and the test databases have none.
  readonly checkout?: string;
}

// The local-only user and password both Compose servers use.
const SERVER_USER = "postgres";
const DEVELOPMENT_SERVER = "127.0.0.1:5434";
const TEST_SERVER = "127.0.0.1:5433";
// The PostgreSQL version of the image both Compose files pin, as
// server_version reports it. Change it with the images.
const SERVER_VERSION = "17.11";
const MAX_NAME_LENGTH = 63;
const PATH_HASH_LENGTH = 12;
const NAME_SEPARATORS = /[^\da-z]+/gu;
// The only names this module makes, so the only ones a reset may drop: a
// checkout's development database, a role's test database, or a scratch
// database beside that.
const DATABASE_NAME = new RegExp(
  `^pb_(?:${DATABASE_ROLES.join("|")})(?:_[\\da-z_]+)?$`,
  "u",
);

function databaseOn(server: string, name: string): LocalDatabase {
  const url = new URL(`postgres://${server}/${name}`);
  url.username = SERVER_USER;
  url.password = SERVER_USER;
  return { name, url: url.href };
}

// The test database for role.
function localDatabase(role: Exclude<DatabaseRole, "dev">): LocalDatabase {
  return databaseOn(TEST_SERVER, `pb_${role}`);
}

// The name of the development database of the worktree at path. The hash keeps
// two paths apart when the readable part is the same.
function worktreeDatabaseName(path: string): string {
  const label = basename(path).toLowerCase().replace(NAME_SEPARATORS, "_");
  const hash = createHash("sha256")
    .update(path)
    .digest("hex")
    .slice(0, PATH_HASH_LENGTH);
  const readable = `pb_dev_${label}`.slice(
    0,
    MAX_NAME_LENGTH - PATH_HASH_LENGTH - 1,
  );
  return `${readable}_${hash}`;
}

// The development database of the checkout at root: pb_dev for the main
// checkout, where .git is a folder, and one of its own for any other.
function developmentDatabase(root: string): LocalDatabase {
  const git = statSync(join(root, ".git"), { throwIfNoEntry: false });
  if (git?.isDirectory() === true) {
    return databaseOn(DEVELOPMENT_SERVER, "pb_dev");
  }
  const checkout = realpathSync.native(root);
  return {
    ...databaseOn(DEVELOPMENT_SERVER, worktreeDatabaseName(checkout)),
    checkout,
  };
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
export {
  DATABASE_ROLES,
  developmentDatabase,
  isLocalDatabaseName,
  localDatabase,
  SERVER_VERSION,
  scratchDatabase,
  worktreeDatabaseName,
};
