import {
  emailsAmong,
  entriesTo,
  type OutboxEmail,
  type OutboxEntry,
  waitForOutbox,
} from "../../../shared/outbox-files-test-kit.ts";
import { PLAYWRIGHT_TIMEOUT_MS } from "../../../shared/test-timeouts.mts";

// The sign-in link in an email's text.
const SIGN_IN_LINK =
  /https?:\/\/\S+\/login\/link\?token=[\w-]+(?:&next=[\w%-]+)?/u;

// Waits until count emails have been sent to address, and returns them,
// oldest first. The site sends each after its response, so it may arrive a
// moment after the page says to check for it.
function waitForEmailsTo(
  address: string,
  count: number,
): Promise<OutboxEmail[]> {
  return waitForOutbox({
    select: (entries: readonly OutboxEntry[]): OutboxEmail[] =>
      emailsAmong(entries, address),
    count,
    description: `emails to ${address}`,
    deadlineMs: PLAYWRIGHT_TIMEOUT_MS,
  });
}

// Waits until the outbox holds count entries to address, emails and
// withheld ones, and returns them, oldest first. A request that would email
// address leaves one entry once its work after the response is done, so
// this waits for that work, whether or not it sent an email.
function waitForOutboxEntriesTo(
  address: string,
  count: number,
): Promise<OutboxEntry[]> {
  return waitForOutbox({
    select: (entries: readonly OutboxEntry[]): OutboxEntry[] =>
      entriesTo(entries, address),
    count,
    description: `outbox entries to ${address}`,
    deadlineMs: PLAYWRIGHT_TIMEOUT_MS,
  });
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
