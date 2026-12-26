import process from "node:process";
import type { Pool } from "pg";
import { updateProcessEnvironment } from "#scripts/node-environment.mts";
import { USER_ID, type UserId } from "#src/domain/shared/ids.ts";
import {
  isSealedWithKeySecret,
  openZoteroSecret,
  sealZoteroSecret,
  ZoteroSecretError,
} from "#src/server/features/zotero/api/zotero-secret.ts";
import { openPool } from "#src/server/shared/db/client.ts";
import { isOpsEnvironment, nonempty, readOpsSettings } from "./environment.ts";

const USAGE =
  "Usage: mise run ops:seal-zotero-keys production|preview|development [--count]";
const SEALED = /^enc:/u;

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
    !(isOpsEnvironment(environment) && (flag === undefined || isCounting)) ||
    extra.length > 0
  ) {
    console.error(USAGE);
    process.exitCode = 2;
    return;
  }

  const settings = await readOpsSettings(environment);
  if (settings === undefined) {
    return;
  }
  const { file, variables, connectionString } = settings;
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
