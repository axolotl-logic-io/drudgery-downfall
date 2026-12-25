import { expect } from "@playwright/test";
import {
  emailsTo,
  type OutboxEmail,
  type OutboxEntry,
  outboxEntriesTo,
} from "#tests/shared/outbox-files-test-kit.ts";

const SIGN_IN_LINK =
  /https?:\/\/\S+\/login\/link\?token=[\w-]+(?:&next=[\w%-]+)?/u;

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

function waitForEmailsTo(
  address: string,
  count: number,
): Promise<OutboxEmail[]> {
  return waitForOutbox(emailsTo, address, count);
}

function waitForOutboxEntriesTo(
  address: string,
  count: number,
): Promise<OutboxEntry[]> {
  return waitForOutbox(outboxEntriesTo, address, count);
}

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
