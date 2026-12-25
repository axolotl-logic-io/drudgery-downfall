import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { readEmailOutboxDir } from "@/server/shared/env.ts";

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

async function emailsTo(address: string): Promise<OutboxEmail[]> {
  const entries = await outboxEntriesTo(address);
  return entries.filter((entry) => entry.kind === "email");
}

export type { OutboxEmail, OutboxEntry };
export { emailsTo, outboxEntriesTo };
