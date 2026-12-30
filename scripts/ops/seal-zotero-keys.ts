import process from "node:process";
import { and, eq } from "drizzle-orm";
import { reportUsage } from "#scripts/development/steps.ts";
import { updateProcessEnvironment } from "#scripts/node-environment.mts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  isSealedWithKeySecret,
  openZoteroSecret,
  sealZoteroSecret,
  ZoteroSecretError,
} from "@/server/features/zotero/api/zotero-secret.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { zoteroConnections } from "@/server/shared/db/tables/zotero.ts";
import { isOpsEnvironment, nonempty, type OpsSettings, withOpsDatabase } from "./environment.ts";

const TASK = "ops:seal-zotero-keys";
const SEALED = /^enc:/u;

interface StoredKey {
  readonly owner: UserId;
  readonly stored: string;
}

type SealOutcome = "sealed" | "changed" | "unreadable";

async function storedKeys(): Promise<StoredKey[]> {
  return await getDb()
    .select({ owner: zoteroConnections.userId, stored: zoteroConnections.apiKey })
    .from(zoteroConnections);
}

async function openKey({ owner, stored }: StoredKey): Promise<string | undefined> {
  try {
    return await openZoteroSecret(stored, { kind: "connection", owner });
  } catch (error) {
    if (error instanceof ZoteroSecretError) {
      return undefined;
    }
    throw error;
  }
}

async function sealKey(key: StoredKey): Promise<SealOutcome> {
  const { owner, stored } = key;
  const apiKey = await openKey(key);
  if (apiKey === undefined) {
    return "unreadable";
  }
  const saved = await getDb()
    .update(zoteroConnections)
    .set({ apiKey: await sealZoteroSecret(apiKey, { kind: "connection", owner }) })
    .where(and(eq(zoteroConnections.userId, owner), eq(zoteroConnections.apiKey, stored)))
    .returning({ owner: zoteroConnections.userId });
  return saved.length === 1 ? "sealed" : "changed";
}

async function sealKeys(): Promise<void> {
  const keys = await storedKeys();
  const done = keys.filter(({ stored }) => isSealedWithKeySecret(stored));
  const opened = (await Promise.all(done.map(openKey))).filter((apiKey) => apiKey !== undefined);
  if (done.length > 0 && opened.length === 0) {
    console.error(
      "Nothing changed: this ZOTERO_KEY_SECRET opens no key that the site sealed with its own. Check that they are the same.",
    );
    process.exitCode = 1;
    return;
  }
  // One at a time, because the site's pool limits how long a query may wait for
  // a connection.
  const outcomes: SealOutcome[] = [];
  for await (const key of keys) {
    if (!isSealedWithKeySecret(key.stored)) {
      outcomes.push(await sealKey(key));
    }
  }
  function count(outcome: SealOutcome): number {
    return outcomes.filter((each) => each === outcome).length;
  }
  console.log(`Sealed with ZOTERO_KEY_SECRET now: ${count("sealed")}`);
  console.log(`Sealed with ZOTERO_KEY_SECRET before: ${opened.length}`);
  console.log(`Changed by the site meanwhile, so run this again: ${count("changed")}`);
  console.log(
    `Left, because these secrets can't open them: ${count("unreadable") + done.length - opened.length}`,
  );
}

async function countKeys(): Promise<void> {
  const keys = await storedKeys();
  const plain = keys.filter(({ stored }) => !SEALED.test(stored)).length;
  const done = keys.filter(({ stored }) => isSealedWithKeySecret(stored)).length;
  console.log(`Plain text: ${plain}`);
  console.log(`Sealed with SESSION_SECRET: ${keys.length - plain - done}`);
  console.log(`Sealed with ZOTERO_KEY_SECRET: ${done}`);
}

// When a secret is missing, this says so and sets the exit code.
function takeSecrets({ file, variables }: OpsSettings): "taken" | "missing" {
  for (const name of ["SESSION_SECRET", "ZOTERO_KEY_SECRET"]) {
    const value = nonempty(variables[name]);
    if (value === undefined) {
      console.error(`${file} has no ${name}. If Vercel hides its value, add it to the file.`);
      process.exitCode = 1;
      return "missing";
    }
    updateProcessEnvironment({ [name]: value });
  }
  return "taken";
}

async function run(args: readonly string[]): Promise<void> {
  const [environment, flag, ...extra] = args;
  const isCounting = flag === "--count";
  if (!(isOpsEnvironment(environment) && (flag === undefined || isCounting)) || extra.length > 0) {
    reportUsage(`mise run ${TASK} production|preview|development [--count]`);
    return;
  }
  await withOpsDatabase(environment, TASK, async (settings) => {
    if (isCounting) {
      await countKeys();
    } else if (takeSecrets(settings) === "taken") {
      await sealKeys();
    }
  });
}

await run(process.argv.slice(2));
