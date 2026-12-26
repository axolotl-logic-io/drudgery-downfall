import { mkdtempDisposable } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  inheritedEnvironment,
  updateProcessEnvironment,
} from "#scripts/node-environment.mts";
import { ROOT } from "#scripts/repository-root.mts";
import { closeDb } from "#src/server/shared/db/client.ts";
import { startFakeZotero } from "#tests/shared/zotero/fake-zotero.ts";
import { fakeZoteroClientEnvironment } from "#tests/shared/zotero/fake-zotero-client.mts";
import {
  DEVELOPER_EMAIL,
  DEVELOPER_NAME,
  localSettings,
} from "./environment.ts";
import { seedNewAccount } from "./seed-account.ts";

const SEALING_SECRETS = ["SESSION_SECRET", "ZOTERO_KEY_SECRET"];

// The site must be able to open the Zotero key that the seed seals.
function sealingSecrets(): Record<string, string> {
  const settings = {
    ...localSettings(ROOT, inheritedEnvironment()),
    ...inheritedEnvironment(),
  };
  return Object.fromEntries(
    SEALING_SECRETS.flatMap((name) => {
      const value = settings[name];
      return value === undefined ? [] : [[name, value]];
    }),
  );
}

/** Makes the developer account with sample data, if it's missing. */
async function seedDeveloperAccount(
  databaseUrl: string,
): Promise<"seeded" | "kept"> {
  await using outbox = await mkdtempDisposable(
    join(tmpdir(), "drudgery-downfall-seed-outbox-"),
  );
  const zotero = await startFakeZotero();
  // The sample data sends invitations, which must not reach Resend.
  updateProcessEnvironment({
    ...sealingSecrets(),
    ...fakeZoteroClientEnvironment(),
    ...Object.fromEntries([
      ["DATABASE_URL", databaseUrl],
      ["EMAIL_TRANSPORT", "outbox"],
      ["EMAIL_OUTBOX_DIR", outbox.path],
      ["ZOTERO_API_ORIGIN", zotero.origin],
      ["ZOTERO_OAUTH_ORIGIN", zotero.origin],
    ]),
  });
  try {
    return await seedNewAccount({
      email: DEVELOPER_EMAIL,
      name: DEVELOPER_NAME,
    });
  } finally {
    await closeDb();
    zotero.server.closeAllConnections();
    await zotero.server[Symbol.asyncDispose]();
  }
}

export { seedDeveloperAccount };
