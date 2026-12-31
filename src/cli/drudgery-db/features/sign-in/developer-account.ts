import { mkdtempDisposable } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startFakeZotero } from "#tests/shared/zotero/fake-zotero.ts";
import { fakeZoteroClientEnvironment } from "#tests/shared/zotero/fake-zotero-client.mts";
import { ROOT } from "@/cli/base/repository-root.mts";
import { localSettings } from "@/cli/drudgery-db/features/setup/environment.ts";
import { inheritedEnvironment, updateProcessEnvironment } from "@/cli/shared/node-environment.mts";
import { closeDb } from "@/server/shared/db/client.ts";
import { seedNewAccount } from "./seed-account.ts";
import { DEVELOPER_EMAIL } from "./sign-in-link-token.ts";

const DEVELOPER_NAME = "Developer";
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

async function seedWithOutbox(databaseUrl: string, outbox: string): Promise<"seeded" | "kept"> {
  const zotero = await startFakeZotero();
  // The sample data sends invitations, which must not reach Resend.
  updateProcessEnvironment({
    ...sealingSecrets(),
    ...fakeZoteroClientEnvironment(),
    ...Object.fromEntries([
      ["DATABASE_URL", databaseUrl],
      ["EMAIL_TRANSPORT", "outbox"],
      ["EMAIL_OUTBOX_DIR", outbox],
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

/** Makes the developer account with sample data, if it's missing. */
async function seedDeveloperAccount(databaseUrl: string): Promise<"seeded" | "kept"> {
  await using outbox = await mkdtempDisposable(join(tmpdir(), "drudgery-downfall-seed-outbox-"));
  return await seedWithOutbox(databaseUrl, outbox.path);
}

export { seedDeveloperAccount };
