// vitest.config.mts loads this in plain Node, where @/ doesn't work. Playwright
// loads it as CommonJS, where import.meta and so ROOT don't work.
import { createHash } from "node:crypto";
import { realpathSync, statSync } from "node:fs";
import { basename, join } from "node:path";

const TEST_ROLES = ["server", "playwright"] as const;
const DATABASE_ROLES = ["dev", ...TEST_ROLES] as const;
type TestRole = (typeof TEST_ROLES)[number];
type DatabaseRole = (typeof DATABASE_ROLES)[number];

interface LocalDatabase {
  readonly name: string;
  readonly url: string;
  readonly checkout?: string;
}

const SERVER_USER = "postgres";
const DEVELOPMENT_SERVER = "127.0.0.1:5434";
const TEST_SERVER = "127.0.0.1:5433";
const SERVER_VERSION = "17.11";
const MAX_NAME_LENGTH = 63;
const PATH_HASH_LENGTH = 12;
// Leaves room in a test database's name for a scratch database's suffix.
const MAX_SUFFIX_LENGTH = 24;
const NAME_SEPARATORS = /[^\da-z]+/gu;
// The only names a reset may drop.
const DATABASE_NAME = new RegExp(`^pb_(?:${DATABASE_ROLES.join("|")})(?:_[\\da-z_]+)?$`, "u");

function databaseOn(server: string, name: string): LocalDatabase {
  const url = new URL(`postgres://${server}/${name}`);
  url.username = SERVER_USER;
  url.password = SERVER_USER;
  return { name, url: url.href };
}

function worktreeDatabaseName(path: string, role: DatabaseRole = "dev"): string {
  const label = basename(path).toLowerCase().replace(NAME_SEPARATORS, "_");
  const hash = createHash("sha256").update(path).digest("hex").slice(0, PATH_HASH_LENGTH);
  const maxLength = role === "dev" ? MAX_NAME_LENGTH : MAX_NAME_LENGTH - MAX_SUFFIX_LENGTH;
  const readable = `pb_${role}_${label}`.slice(0, maxLength - PATH_HASH_LENGTH - 1);
  return `${readable}_${hash}`;
}

function checkoutDatabase(server: string, role: DatabaseRole, root: string): LocalDatabase {
  const git = statSync(join(root, ".git"), { throwIfNoEntry: false });
  if (git?.isDirectory() === true) {
    return databaseOn(server, `pb_${role}`);
  }
  const checkout = realpathSync.native(root);
  return {
    ...databaseOn(server, worktreeDatabaseName(checkout, role)),
    checkout,
  };
}

function developmentDatabase(root: string): LocalDatabase {
  return checkoutDatabase(DEVELOPMENT_SERVER, "dev", root);
}

function localDatabase(role: TestRole, root: string): LocalDatabase {
  return checkoutDatabase(TEST_SERVER, role, root);
}

function isWorktreeDatabaseName(name: string, checkout: string): boolean {
  return (
    name === worktreeDatabaseName(checkout) ||
    TEST_ROLES.some((role) => {
      const own = worktreeDatabaseName(checkout, role);
      return name === own || name.startsWith(`${own}_`);
    })
  );
}

function isLocalDatabaseName(name: string): boolean {
  return name.length <= MAX_NAME_LENGTH && DATABASE_NAME.test(name);
}

export type { DatabaseRole, LocalDatabase };
export {
  DATABASE_ROLES,
  developmentDatabase,
  isLocalDatabaseName,
  isWorktreeDatabaseName,
  localDatabase,
  SERVER_VERSION,
  worktreeDatabaseName,
};
