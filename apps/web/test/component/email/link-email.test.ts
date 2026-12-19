import { describe, expect, test } from "vitest";
import { linkEmail } from "@/server/infrastructure/email/link-email.ts";

const LINE_SEPARATOR = "\u2028";
const NEXT_LINE = "\u0085";

describe("link email", () => {
  test.each([
    { subject: "Join the grimoire", expected: "Join the grimoire" },
    {
      subject: ` Join\r\nthe${NEXT_LINE}grimoire${LINE_SEPARATOR}today `,
      expected: "Join the grimoire today",
    },
  ])("sends a single-line subject", ({ subject, expected }) => {
    const message = linkEmail({
      to: "reader@example.com",
      subject,
      before: ["Hello."],
      url: "https://drudgery.fun/join",
      linkText: "Open the grimoire",
      after: [],
      signOff: "Yours,",
      signature: "Vellum's Quill",
      idempotencyKey: "invite-1",
    });

    expect(message.subject).toBe(expected);
  });
});
