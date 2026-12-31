import { and, eq } from "drizzle-orm";
import type { CommandAnswer } from "@/cli/base/command.ts";
import { CommandError } from "@/cli/base/command-error.ts";
import { type Environment, nonempty } from "@/cli/drudgery-ops/shared/environments.ts";
import { type OpsSettings, withOpsDatabase } from "@/cli/drudgery-ops/shared/ops-database.ts";
import { updateProcessEnvironment } from "@/cli/shared/node-environment.mts";
import type { UserId } from "@/domain/shared/ids.ts";
import {
  isSealedWithKeySecret,
  openZoteroSecret,
  sealZoteroSecret,
  ZoteroSecretError,
} from "@/server/features/zotero/api/zotero-secret.ts";
import { getDb } from "@/server/shared/db/client.ts";
import { zoteroConnections } from "@/server/shared/db/tables/zotero.ts";

const OPERATION = "zotero seal-keys";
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

async function sealKeys(): Promise<CommandAnswer> {
  const keys = await storedKeys();
  const done = keys.filter(({ stored }) => isSealedWithKeySecret(stored));
  const opened = (await Promise.all(done.map(openKey))).filter((apiKey) => apiKey !== undefined);
  if (done.length > 0 && opened.length === 0) {
    throw new CommandError(
      "Nothing changed: this ZOTERO_KEY_SECRET opens no key that the site sealed with its own. Check that they are the same.",
    );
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
  const data = {
    sealed: count("sealed"),
    sealedBefore: opened.length,
    changed: count("changed"),
    unreadable: count("unreadable") + done.length - opened.length,
  };
  return {
    text: [
      `Sealed with ZOTERO_KEY_SECRET now: ${data.sealed}`,
      `Sealed with ZOTERO_KEY_SECRET before: ${data.sealedBefore}`,
      `Changed by the site meanwhile, so run this again: ${data.changed}`,
      `Left, because these secrets can't open them: ${data.unreadable}`,
    ].join("\n"),
    data,
  };
}

async function countKeys(): Promise<CommandAnswer> {
  const keys = await storedKeys();
  const plain = keys.filter(({ stored }) => !SEALED.test(stored)).length;
  const done = keys.filter(({ stored }) => isSealedWithKeySecret(stored)).length;
  const data = { plain, sessionSecret: keys.length - plain - done, keySecret: done };
  return {
    text: [
      `Plain text: ${data.plain}`,
      `Sealed with SESSION_SECRET: ${data.sessionSecret}`,
      `Sealed with ZOTERO_KEY_SECRET: ${data.keySecret}`,
    ].join("\n"),
    data,
  };
}

function takeSecrets({ file, variables }: OpsSettings): void {
  for (const name of ["SESSION_SECRET", "ZOTERO_KEY_SECRET"]) {
    const value = nonempty(variables[name]);
    if (value === undefined) {
      throw new CommandError(
        `${file} has no ${name}. If Vercel hides its value, add it to the file.`,
      );
    }
    updateProcessEnvironment({ [name]: value });
  }
}

/** Seals an environment's stored Zotero keys, or only counts them. */
function sealStoredKeys(environment: Environment, isCounting: boolean): Promise<CommandAnswer> {
  return withOpsDatabase(environment, OPERATION, (settings) => {
    if (isCounting) {
      return countKeys();
    }
    takeSecrets(settings);
    return sealKeys();
  });
}

export { sealStoredKeys };
