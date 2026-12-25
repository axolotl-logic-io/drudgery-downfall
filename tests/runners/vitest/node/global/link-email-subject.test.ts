import { describe, expect, test } from "vitest";
import { linkEmail } from "@/server/shared/email/link-email.ts";

const LINE_SEPARATOR = "\u2028";
const NEXT_LINE = "\u0085";

describe("link email", () => {
  test("sends a single-line subject", () => {
    const message = linkEmail({
      to: "reader@example.com",
      subject: ` Join\r\nthe${NEXT_LINE}grimoire${LINE_SEPARATOR}today `,
      before: ["Hello."],
      url: "https://drudgery.fun/join",
      linkText: "Open the grimoire",
      after: [],
      signOff: "Yours,",
      signature: "Vellum's Quill",
      idempotencyKey: "invite-1",
    });

    expect(message.subject).toBe("Join the grimoire today");
  });
});
