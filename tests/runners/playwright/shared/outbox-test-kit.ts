import { expect } from "@playwright/test";
import {
  emailsTo,
  type OutboxEmail,
  type OutboxEntry,
  outboxEntriesTo,
} from "#tests/shared/outbox-files-test-kit.ts";

// The sign-in link in an email's text.
const SIGN_IN_LINK =
  /https?:\/\/\S+\/login\/link\?token=[\w-]+(?:&next=[\w%-]+)?/u;

// Reads the outbox until it holds count of the entries that read finds for
// address, and returns them.
async function waitForOutbox<Entry>(
  read: (address: string) => Promise<Entry[]>,
  address: string,
  count: number,
): Promise<Entry[]> {
  await expect
    .poll(() => read(address), `the outbox for ${address}`)
    .toHaveLength(count);
  return await read(address);
}

// Waits until count emails have been sent to address, and returns them,
// oldest first. The site sends each after its response, so it may arrive a
// moment after the page says to check for it.
function waitForEmailsTo(
  address: string,
  count: number,
): Promise<OutboxEmail[]> {
  return waitForOutbox(emailsTo, address, count);
}

// Waits until the outbox holds count entries to address, emails and
// withheld ones, and returns them, oldest first. A request that would email
// address leaves one entry once its work after the response is done, so
// this waits for that work, whether or not it sent an email.
function waitForOutboxEntriesTo(
  address: string,
  count: number,
): Promise<OutboxEntry[]> {
  return waitForOutbox(outboxEntriesTo, address, count);
}

// The sign-in link the email holds, which must be there.
function signInLinkIn(email: OutboxEmail | undefined): string {
  const [link] = SIGN_IN_LINK.exec(email?.text ?? "") ?? [];
  if (link === undefined) {
    throw new Error(
      `No sign-in link in the email "${email?.subject ?? "(no email)"}"`,
    );
  }
  return link;
}

export { signInLinkIn, waitForEmailsTo, waitForOutboxEntriesTo };
