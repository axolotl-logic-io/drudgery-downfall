// Node built-ins only: setup reads this before npm ci.
import { createHash } from "node:crypto";
import { realpathSync, statSync } from "node:fs";
import { basename, join } from "node:path";

const DATABASE_ROLES = ["dev", "server", "playwright"] as const;
type DatabaseRole = (typeof DATABASE_ROLES)[number];

interface LocalDatabase {
  readonly name: string;
  readonly url: string;
  readonly checkout?: string;
}

const SERVER_USER = "postgres";
const DEVELOPMENT_SERVER = "127.0.0.1:5434";
const TEST_SERVER = "127.0.0.1:5433";
// Change it with the Compose images.
const SERVER_VERSION = "17.11";
const MAX_NAME_LENGTH = 63;
const PATH_HASH_LENGTH = 12;
const NAME_SEPARATORS = /[^\da-z]+/gu;
// The only names a reset may drop.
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

function localDatabase(role: Exclude<DatabaseRole, "dev">): LocalDatabase {
  return databaseOn(TEST_SERVER, `pb_${role}`);
}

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

function scratchDatabase(suffix: string): LocalDatabase {
  return databaseOn(TEST_SERVER, `${localDatabase("server").name}_${suffix}`);
}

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
