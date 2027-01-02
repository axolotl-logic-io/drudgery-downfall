// Playwright loads this as CommonJS, where import.meta and so ROOT don't work.
import { createHash } from "node:crypto";
import { realpathSync, statSync } from "node:fs";
import { basename, join } from "node:path";

const DATABASE_ROLES = ["dev", "preview"] as const;
// Older branches still make these, so cleanup has to know them.
const FORMER_ROLES = ["server", "playwright", "measure"] as const;
const RUN_ROLES = ["preview", ...FORMER_ROLES] as const;
type DatabaseRole = (typeof DATABASE_ROLES)[number];
type FormerRole = (typeof FORMER_ROLES)[number];

interface LocalDatabase {
  readonly name: string;
  readonly url: string;
  readonly checkout?: string;
}

const SERVER_USER = "postgres";
const SERVER = "127.0.0.1:5434";
const SERVER_VERSION = "17.11";
const MAX_NAME_LENGTH = 63;
const PATH_HASH_LENGTH = 12;
// Leaves room in a run's database name for a scratch database's suffix.
const MAX_SUFFIX_LENGTH = 24;
const NAME_SEPARATORS = /[^\da-z]+/gu;
// The only names a reset may drop.
const DATABASE_NAME = new RegExp(
  `^pb_(?:${["dev", ...RUN_ROLES].join("|")})(?:_[\\da-z_]+)?$`,
  "u",
);

function databaseNamed(name: string): LocalDatabase {
  const url = new URL(`postgres://${SERVER}/${name}`);
  url.username = SERVER_USER;
  url.password = SERVER_USER;
  return { name, url: url.href };
}

function worktreeDatabaseName(path: string, role: DatabaseRole | FormerRole = "dev"): string {
  const label = basename(path).toLowerCase().replace(NAME_SEPARATORS, "_");
  const hash = createHash("sha256").update(path).digest("hex").slice(0, PATH_HASH_LENGTH);
  const maxLength = role === "dev" ? MAX_NAME_LENGTH : MAX_NAME_LENGTH - MAX_SUFFIX_LENGTH;
  const readable = `pb_${role}_${label}`.slice(0, maxLength - PATH_HASH_LENGTH - 1);
  return `${readable}_${hash}`;
}

function checkoutDatabase(role: DatabaseRole, root: string): LocalDatabase {
  const git = statSync(join(root, ".git"), { throwIfNoEntry: false });
  if (git?.isDirectory() === true) {
    return databaseNamed(`pb_${role}`);
  }
  const checkout = realpathSync.native(root);
  return {
    ...databaseNamed(worktreeDatabaseName(checkout, role)),
    checkout,
  };
}

function developmentDatabase(root: string): LocalDatabase {
  return checkoutDatabase("dev", root);
}

/** The database that a temporary preview makes and drops. */
function previewDatabase(root: string): LocalDatabase {
  return checkoutDatabase("preview", root);
}

function isWorktreeDatabaseName(name: string, checkout: string): boolean {
  return (
    name === worktreeDatabaseName(checkout) ||
    RUN_ROLES.some((role) => {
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
  previewDatabase,
  SERVER_VERSION,
  worktreeDatabaseName,
};
