import { mkdtempDisposable } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { updateProcessEnvironment } from "@/cli/shared/node-environment.mts";
import { closeDb } from "@/server/shared/db/client.ts";
import { seedNewAccount } from "./seed-account.ts";
import { DEVELOPER_EMAIL } from "./sign-in-link-token.ts";

const DEVELOPER_NAME = "Developer";

async function seedWithOutbox(databaseUrl: string, outbox: string): Promise<"seeded" | "kept"> {
  // The sample data sends invitations, which must not reach Resend.
  updateProcessEnvironment(
    Object.fromEntries([
      ["DATABASE_URL", databaseUrl],
      ["EMAIL_TRANSPORT", "outbox"],
      ["EMAIL_OUTBOX_DIR", outbox],
    ]),
  );
  try {
    return await seedNewAccount({
      email: DEVELOPER_EMAIL,
      name: DEVELOPER_NAME,
    });
  } finally {
    await closeDb();
  }
}

/** Makes the developer account with sample data, if it's missing. */
async function seedDeveloperAccount(databaseUrl: string): Promise<"seeded" | "kept"> {
  await using outbox = await mkdtempDisposable(join(tmpdir(), "drudgery-downfall-seed-outbox-"));
  return await seedWithOutbox(databaseUrl, outbox.path);
}

export { seedDeveloperAccount };
