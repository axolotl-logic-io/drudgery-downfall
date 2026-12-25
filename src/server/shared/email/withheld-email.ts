import { writeWithheldToOutbox } from "@/server/shared/email/outbox.ts";
import { readEmailOutboxDir, readEmailTransport } from "@/server/shared/env.ts";

async function withholdEmail(to: string): Promise<void> {
  if (readEmailTransport() === "outbox") {
    await writeWithheldToOutbox(to, readEmailOutboxDir());
  }
}

export { withholdEmail };
