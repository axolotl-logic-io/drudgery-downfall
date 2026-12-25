// Sending an email with retries, over a stand-in for Resend's HTTP API.

import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import type { EmailMessage } from "@/server/shared/email/email-message.ts";
import { sendEmailWithRetries } from "@/server/shared/email/send-email.ts";

const MESSAGE: EmailMessage = {
  to: "reader@example.com",
  subject: "Your sign-in link",
  text: "Open the link.",
  html: "<p>Open the link.</p>",
  idempotencyKey: "sign-in-1",
};

const fetchStub = vi.fn<typeof fetch>();

function failure(status: number, name: string): Response {
  return Response.json({ statusCode: status, name, message: name }, { status });
}

// Sends the message, letting every wait between tries pass.
async function send(): Promise<unknown> {
  const sent = sendEmailWithRetries(MESSAGE).then(
    () => "sent",
    (error: unknown) => error,
  );
  await vi.runAllTimersAsync();
  return await sent;
}

function sentKeys(): (string | null)[] {
  return fetchStub.mock.calls.map(([, init]) =>
    new Headers(init?.headers).get("Idempotency-Key"),
  );
}

describe("an email sent with retries", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    vi.stubEnv("EMAIL_TRANSPORT", "resend");
    vi.stubEnv("EMAIL_FROM_ADDRESS", "vellum@example.com");
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.stubGlobal("fetch", fetchStub);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    fetchStub.mockReset();
  });

  test("goes again, under the same key, after a failure that may pass", async () => {
    fetchStub
      .mockResolvedValueOnce(
        failure(HTTP_STATUS.internalServerError, "internal_server_error"),
      )
      .mockResolvedValueOnce(Response.json({ id: "sent-1" }));

    await expect(send()).resolves.toBe("sent");
    expect(sentKeys()).toStrictEqual(["sign-in-1", "sign-in-1"]);
  });

  test("is given up after three tries", async () => {
    fetchStub.mockImplementation(() =>
      Promise.resolve(
        failure(HTTP_STATUS.internalServerError, "internal_server_error"),
      ),
    );

    await expect(send()).resolves.toMatchObject({ problem: "retryable" });
    expect(sentKeys()).toStrictEqual(["sign-in-1", "sign-in-1", "sign-in-1"]);
  });

  test.for([
    { status: 429, name: "daily_quota_exceeded", problem: "quota" },
    { status: 403, name: "invalid_api_key", problem: "configuration" },
    { status: 422, name: "validation_error", problem: "our-bug" },
  ])(
    "goes once when its problem is $problem",
    async ({ status, name, problem }) => {
      fetchStub.mockResolvedValue(failure(status, name));

      await expect(send()).resolves.toMatchObject({ problem });
      expect(sentKeys()).toStrictEqual(["sign-in-1"]);
    },
  );
});
