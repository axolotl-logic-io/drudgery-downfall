// The site's one way to send an email. EMAIL_TRANSPORT chooses how: through
// Resend, as production does, or into the Playwright tests' file outbox.
import { EmailError } from "@/server/shared/email/email-failure.ts";
import type { EmailMessage } from "@/server/shared/email/email-message.ts";
import { writeToOutbox } from "@/server/shared/email/outbox.ts";
import { sendWithResend } from "@/server/shared/email/resend.ts";
import {
  readEmailOutboxDir,
  readEmailTransport,
  readResendApiKey,
} from "@/server/shared/env.ts";

const SECOND_TRY_WAIT_MS = 1000;
const THIRD_TRY_WAIT_MS = 3000;
const RETRY_WAITS_MS: readonly number[] = [
  SECOND_TRY_WAIT_MS,
  THIRD_TRY_WAIT_MS,
];

// Sends the message, once per idempotency key. Throws an EmailError,
// with its problem, when Resend doesn't take the email.
async function sendEmail(message: EmailMessage): Promise<void> {
  if (readEmailTransport() === "outbox") {
    await writeToOutbox(message, readEmailOutboxDir());
    return;
  }
  await sendWithResend(message, readResendApiKey(), fetch);
}

function waitFor(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

// Sends the message, trying again while its problem is retryable and a wait is
// left. Every try carries the same idempotency key, so a try whose answer was
// lost sends no second email.
async function sendEmailWithRetries(
  message: EmailMessage,
  waits: readonly number[] = RETRY_WAITS_MS,
): Promise<void> {
  const [wait, ...laterWaits] = waits;
  try {
    await sendEmail(message);
  } catch (error) {
    if (
      wait === undefined ||
      !(error instanceof EmailError) ||
      error.problem !== "retryable"
    ) {
      throw error;
    }
    await waitFor(wait);
    await sendEmailWithRetries(message, laterWaits);
  }
}

export { sendEmail, sendEmailWithRetries };
