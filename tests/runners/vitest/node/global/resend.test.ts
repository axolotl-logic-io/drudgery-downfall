import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { t } from "#tests/shared/site-text.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import type { EmailMessage } from "@/server/shared/email/email-message.ts";
import { sendWithResend } from "@/server/shared/email/resend.ts";

const MESSAGE: EmailMessage = {
  to: "reader@example.com",
  subject: "Your sign-in link",
  text: "Open the link.",
  html: "<p>Open the link.</p>",
  senderName: t("emailSender.name"),
  idempotencyKey: "sign-in-1",
};

const FUNCTION_LIMIT_MS = 60_000;

const EXPIRED = new DOMException("Deadline expired", "TimeoutError");

function send(fetchFn: typeof fetch): Promise<void> {
  return sendWithResend(MESSAGE, "test-key", fetchFn);
}

describe("an email request", () => {
  beforeEach(() => {
    vi.stubEnv("EMAIL_FROM_ADDRESS", "vellum@example.com");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("has a deadline well within the platform's limit", async () => {
    const timeout = vi.spyOn(AbortSignal, "timeout");
    const fetchFn = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ id: "sent-1" }));
    await send(fetchFn);

    expect(timeout).toHaveBeenCalledTimes(1);
    expect(timeout.mock.lastCall?.[0]).toBeLessThan(FUNCTION_LIMIT_MS / 2);
    expect(fetchFn.mock.lastCall?.[1]?.signal).toBe(
      timeout.mock.results[0]?.value,
    );
  });

  test("that passes its deadline without an answer may be sent again", async () => {
    vi.spyOn(AbortSignal, "timeout").mockReturnValue(
      AbortSignal.abort(EXPIRED),
    );

    await expect(
      send(async (_url, init) => {
        await Promise.resolve();
        init?.signal?.throwIfAborted();
        return Response.json({ id: "sent-1" });
      }),
    ).rejects.toMatchObject({
      name: "EmailError",
      problem: "retryable",
      cause: EXPIRED,
    });
  });

  test.for([HTTP_STATUS.ok, HTTP_STATUS.internalServerError])(
    "that passes its deadline partway through a %i answer may be sent again",
    async (status) => {
      const cutOff = new ReadableStream({
        start(controller: ReadableStreamDefaultController): void {
          controller.error(EXPIRED);
        },
      });

      await expect(
        send(() => Promise.resolve(new Response(cutOff, { status }))),
      ).rejects.toMatchObject({
        name: "EmailError",
        problem: "retryable",
        cause: EXPIRED,
      });
    },
  );

  test("whose answer isn't JSON is the site's to look into", async () => {
    await expect(
      send(() =>
        Promise.resolve(new Response("<html>", { status: HTTP_STATUS.ok })),
      ),
    ).rejects.toMatchObject({ name: "EmailError", problem: "our-bug" });
  });
});
