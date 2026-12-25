// The emails the site under test sent, and the ones it chose not to send:
// with EMAIL_TRANSPORT "outbox" (scripts/test-env/suite-environment.ts), each
// is a JSON file in EMAIL_OUTBOX_DIR, which src/server/shared/email/outbox.ts
// writes. For the Playwright tests:
// tests/runners/playwright/shared/outbox-test-kit.ts waits on it, and some
// tests read it at once. One of the files that may use Node's file system
// (biome.jsonc).

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { readEmailOutboxDir } from "@/server/shared/env.ts";

// Each entry's sequence is greater than every earlier entry's from the same
// process. Each test's addresses are its own, and one process,
// Playwright's site or a server test's worker, writes every entry to them.
const SEQUENCE = z.int().positive();

const OUTBOX_EMAIL = z.object({
  kind: z.literal("email"),
  sequence: SEQUENCE,
  from: z.string(),
  to: z.string(),
  subject: z.string(),
  text: z.string(),
  html: z.string(),
  sentAt: z.iso.datetime(),
});

// An email the site was asked for and didn't send
// (src/server/shared/email/withheld-email.ts).
const WITHHELD_EMAIL = z.object({
  kind: z.literal("withheld"),
  sequence: SEQUENCE,
  to: z.string(),
  withheldAt: z.iso.datetime(),
});

const OUTBOX_ENTRY = z.discriminatedUnion("kind", [
  OUTBOX_EMAIL,
  WITHHELD_EMAIL,
]);

type OutboxEmail = z.infer<typeof OUTBOX_EMAIL>;
type OutboxEntry = z.infer<typeof OUTBOX_ENTRY>;

// The names of the files in the outbox folder, which the site makes with its
// first entry.
async function outboxFiles(directory: string): Promise<string[]> {
  try {
    return await readdir(directory);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

// The entries to address so far, emails and withheld ones, oldest first.
async function outboxEntriesTo(address: string): Promise<OutboxEntry[]> {
  const directory = readEmailOutboxDir();
  const names = await outboxFiles(directory);
  const entries = await Promise.all(
    names
      .filter((name) => name.endsWith(".json"))
      .map(async (name) =>
        OUTBOX_ENTRY.parse(
          JSON.parse(await readFile(join(directory, name), "utf8")),
        ),
      ),
  );
  return entries
    .filter((entry) => entry.to === address)
    .toSorted((first, second) => first.sequence - second.sequence);
}

// The emails sent to address so far, oldest first.
async function emailsTo(address: string): Promise<OutboxEmail[]> {
  const entries = await outboxEntriesTo(address);
  return entries.filter((entry) => entry.kind === "email");
}

export type { OutboxEmail, OutboxEntry };
export { emailsTo, outboxEntriesTo };
