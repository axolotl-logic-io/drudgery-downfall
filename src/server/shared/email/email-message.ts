import { readEmailFromAddress } from "@/server/shared/env.ts";

function emailSender(name: string): string {
  return `${name} <${readEmailFromAddress()}>`;
}

interface EmailMessage {
  readonly senderName: string;
  readonly to: string;
  readonly subject: string;
  readonly text: string;
  readonly html: string;
  readonly idempotencyKey: string;
}

export type { EmailMessage };
export { emailSender };
