import { mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  type EmailMessage,
  emailSender,
} from "@/server/shared/email/email-message.ts";
import { systemNow } from "@/util/shared/clock.ts";

const UNSAFE_FILE_NAME_CHARACTERS = /[^\w.-]/gu;

const ENTRIES_WRITTEN = Symbol.for(
  "drudgery-downfall.email-outbox.entries-written",
);

function nextSequence(): number {
  const sequence = Number(Reflect.get(globalThis, ENTRIES_WRITTEN) ?? 0) + 1;
  Reflect.set(globalThis, ENTRIES_WRITTEN, sequence);
  return sequence;
}

// Renamed into place, because tests read the folder while other emails are
// being written.
async function writeEntry(
  directory: string,
  fileName: string,
  entry: Readonly<Record<string, string | number>>,
): Promise<void> {
  const path = join(directory, fileName);
  const writingPath = `${path}.${crypto.randomUUID()}.tmp`;
  await mkdir(directory, { recursive: true });
  await writeFile(writingPath, JSON.stringify(entry));
  await rename(writingPath, path);
}

async function writeToOutbox(
  message: EmailMessage,
  directory: string,
): Promise<void> {
  await writeEntry(
    directory,
    `${message.idempotencyKey.replaceAll(UNSAFE_FILE_NAME_CHARACTERS, "-")}.json`,
    {
      kind: "email",
      sequence: nextSequence(),
      from: emailSender(message.senderName),
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      sentAt: systemNow().toISOString(),
    },
  );
}

async function writeWithheldToOutbox(
  to: string,
  directory: string,
): Promise<void> {
  await writeEntry(directory, `withheld-${crypto.randomUUID()}.json`, {
    kind: "withheld",
    sequence: nextSequence(),
    to,
    withheldAt: systemNow().toISOString(),
  });
}

export { writeToOutbox, writeWithheldToOutbox };
