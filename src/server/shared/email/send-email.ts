// The site's one way to send an email. EMAIL_TRANSPORT chooses how: through
// Resend, as production does, or into the Playwright tests' file outbox.
import type { EmailMessage } from "@/server/shared/email/email-message.ts";
import { writeToOutbox } from "@/server/shared/email/outbox.ts";
import { sendWithResend } from "@/server/shared/email/resend.ts";
import {
  readEmailOutboxDir,
  readEmailTransport,
  readResendApiKey,
} from "@/server/shared/env.ts";

// Sends the message, once per idempotency key. Throws an EmailError,
// with its problem, when Resend doesn't take the email.
async function sendEmail(message: EmailMessage): Promise<void> {
  if (readEmailTransport() === "outbox") {
    await writeToOutbox(message, readEmailOutboxDir());
    return;
  }
  await sendWithResend(message, readResendApiKey(), fetch);
}

export { sendEmail };
