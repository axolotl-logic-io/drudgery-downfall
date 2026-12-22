// The email that holds a sign-in link, in Vellum's voice, as plain text and
// as simple HTML.

import { LOGIN_EMAIL_COPY } from "@/copy/login.ts";
import type { EmailMessage } from "@/server/infrastructure/email/email-message.ts";
import { linkEmail } from "@/server/infrastructure/email/link-email.ts";

// The email to `to` holding the link at url, sent once per idempotencyKey.
export function signInLinkEmail({
  to,
  url,
  idempotencyKey,
}: {
  readonly to: string;
  readonly url: string;
  readonly idempotencyKey: string;
}): EmailMessage {
  const { subject, greeting, intro, linkText, expiry, signOff, signature } =
    LOGIN_EMAIL_COPY;
  return linkEmail({
    to,
    subject,
    before: [greeting, intro],
    url,
    linkText,
    after: [expiry],
    signOff,
    signature,
    idempotencyKey,
  });
}
