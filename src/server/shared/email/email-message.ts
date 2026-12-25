import { EMAIL_SENDER_COPY } from "@/copy/shared/site.ts";
import { readEmailFromAddress } from "@/server/shared/env.ts";

function emailSender(): string {
  return `${EMAIL_SENDER_COPY.name} <${readEmailFromAddress()}>`;
}

interface EmailMessage {
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
  readonly idempotencyKey: string;
}

export type { EmailMessage };
export { emailSender };
