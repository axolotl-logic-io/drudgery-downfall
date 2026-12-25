// `mise run ops:seal-zotero-keys <environment> [--count]`: seals that
// environment's stored Zotero keys with its ZOTERO_KEY_SECRET, both those that
// SESSION_SECRET sealed and those in plain text. With --count it changes
// nothing and needs no secret. The settings come from the file that
// `mise run ops:env` pulled. Prints counts, never a key.
//
// Run it once the release that has ZOTERO_KEY_SECRET is live, because an
// earlier build can't open what this seals. The site can stay up: a row changes
// only if it still holds the key that was read. A second run seals what is left.

import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { parseEnv } from "node:util";
import type { Pool } from "pg";
import {
  processSetting,
  updateProcessEnvironment,
} from "#scripts/node-environment.ts";
import { USER_ID, type UserId } from "#src/domain/shared/ids.ts";
import {
  isSealedWithKeySecret,
  openZoteroSecret,
  sealZoteroSecret,
  ZoteroSecretError,
} from "#src/server/features/zotero/api/zotero-secret.ts";
import { openPool } from "#src/server/shared/db/client.ts";

const ENVIRONMENTS: ReadonlySet<string> = new Set([
  "production",
  "preview",
  "development",
]);
const USAGE =
  "Usage: mise run ops:seal-zotero-keys production|preview|development [--count]";
const SEALED = /^enc:/u;

// A variable's trimmed value, or undefined when it's unset or blank. A pulled
// sensitive variable can come back as an empty string.
function nonempty(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed === "" ? undefined : trimmed;
}

interface StoredKey {
  readonly owner: UserId;
  readonly stored: string;
}

async function storedKeys(pool: Pool): Promise<StoredKey[]> {
  const { rows } = await pool.query<{
    readonly owner: string;
    readonly stored: string;
  }>("select user_id as owner, api_key as stored from zotero_connections");
  return rows.map(({ owner, stored }) => ({
    owner: USER_ID.parse(owner),
    stored,
  }));
}

// The key, or undefined when these secrets can't open it.
async function openKey({
  owner,
  stored,
}: StoredKey): Promise<string | undefined> {
  try {
    return await openZoteroSecret(stored, { kind: "connection", owner });
  } catch (error) {
    if (error instanceof ZoteroSecretError) {
      return undefined;
    }
    throw error;
  }
}

async function sealKey(
  pool: Pool,
  key: StoredKey,
): Promise<"sealed" | "changed" | "unreadable"> {
  const { owner, stored } = key;
  const apiKey = await openKey(key);
  if (apiKey === undefined) {
    return "unreadable";
  }
  const { rowCount } = await pool.query(
    "update zotero_connections set api_key = $1 where user_id = $2 and api_key = $3",
    [
      await sealZoteroSecret(apiKey, { kind: "connection", owner }),
      owner,
      stored,
    ],
  );
  return rowCount === 1 ? "sealed" : "changed";
}

async function sealKeys(pool: Pool): Promise<void> {
  const keys = await storedKeys(pool);
  const done = keys.filter(({ stored }) => isSealedWithKeySecret(stored));
  const opened = (await Promise.all(done.map(openKey))).filter(
    (apiKey) => apiKey !== undefined,
  );
  if (done.length > 0 && opened.length === 0) {
    console.error(
      "Nothing changed: this ZOTERO_KEY_SECRET opens no key that the site sealed with its own. Check that they are the same.",
    );
    process.exitCode = 1;
    return;
  }
  const outcomes = await Promise.all(
    keys
      .filter(({ stored }) => !isSealedWithKeySecret(stored))
      .map((key) => sealKey(pool, key)),
  );
  function count(outcome: (typeof outcomes)[number]): number {
    return outcomes.filter((each) => each === outcome).length;
  }
  console.log(`Sealed with ZOTERO_KEY_SECRET now: ${count("sealed")}`);
  console.log(`Sealed with ZOTERO_KEY_SECRET before: ${opened.length}`);
  console.log(
    `Changed by the site meanwhile, so run this again: ${count("changed")}`,
  );
  console.log(
    `Left, because these secrets can't open them: ${count("unreadable") + done.length - opened.length}`,
  );
}

async function countKeys(pool: Pool): Promise<void> {
  const keys = await storedKeys(pool);
  const plain = keys.filter(({ stored }) => !SEALED.test(stored)).length;
  const done = keys.filter(({ stored }) =>
    isSealedWithKeySecret(stored),
  ).length;
  console.log(`Plain text: ${plain}`);
  console.log(`Sealed with SESSION_SECRET: ${keys.length - plain - done}`);
  console.log(`Sealed with ZOTERO_KEY_SECRET: ${done}`);
}

async function run(args: readonly string[]): Promise<void> {
  const [environment, flag, ...extra] = args;
  const isCounting = flag === "--count";
  if (
    environment === undefined ||
    !ENVIRONMENTS.has(environment) ||
    !(flag === undefined || isCounting) ||
    extra.length > 0
  ) {
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }

  // The same directory as scripts/ops/project.sh's OPS_ENV_DIR.
  const dir =
    nonempty(processSetting("opsDir")) ??
    join(homedir(), ".config/drudgery-downfall");
  const file = join(dir, `${environment}.env`);
  let variables: NodeJS.Dict<string>;
  try {
    variables = parseEnv(await readFile(file, "utf8"));
  } catch {
    console.error(`No ${file}. Run \`mise run ops:env ${environment}\` first.`);
    process.exitCode = 1;
    return;
  }
  const { DATABASE_URL_UNPOOLED, DATABASE_URL } = variables;
  const connectionString =
    nonempty(DATABASE_URL_UNPOOLED) ?? nonempty(DATABASE_URL);
  if (connectionString === undefined) {
    console.error(`${file} has no DATABASE_URL.`);
    process.exitCode = 1;
    return;
  }
  if (!isCounting) {
    for (const name of ["SESSION_SECRET", "ZOTERO_KEY_SECRET"]) {
      const value = nonempty(variables[name]);
      if (value === undefined) {
        console.error(
          `${file} has no ${name}. If Vercel hides its value, add it to the file.`,
        );
        process.exitCode = 1;
        return;
      }
      updateProcessEnvironment({ [name]: value });
    }
  }

  const pool = openPool(connectionString);
  try {
    await (isCounting ? countKeys(pool) : sealKeys(pool));
  } finally {
    await pool.end();
  }
}

await run(process.argv.slice(2));
