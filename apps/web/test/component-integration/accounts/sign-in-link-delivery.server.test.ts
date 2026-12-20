import { describe, expect, test, vi } from "vitest";
import { getDb } from "@/server/infrastructure/db/client.ts";
import { endRateLimitWindowsFor } from "@/server/writes/accounts/rate-limits.ts";
import { requestSignInLink } from "@/server/writes/accounts/sign-in-links.ts";
import { emailsTo } from "../../support/email/outbox-files.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { spyOnErrorLog } from "../errors/error-log-spy.ts";
import { afterTasksDone } from "../test-database/after-test-kit.ts";
import { testClientAddress } from "../test-database/client-address.ts";

async function requestAndFinish(email: string): Promise<void> {
  const clientKey = testClientAddress();
  try {
    await requestSignInLink({
      email,
      requestHeaders: new Headers({
        host: "another.example.test",
        origin: "https://another.example.test",
        "x-forwarded-for": clientKey,
      }),
    });
    await afterTasksDone();
  } finally {
    await endRateLimitWindowsFor({ clientKey });
  }
}

describe("sign in link delivery", () => {
  test("the email points to the configured site even when request headers name another site", async () => {
    const user = await testUser();

    await requestAndFinish(user.email);
    const emails = await emailsTo(user.email);
    const [email] = emails;

    expect(emails).toHaveLength(1);
    expect(email?.text).toContain("http://localhost:3494/login/link?token=");
  });

  test("after-response work reports an unexpected storage failure without sending email", async () => {
    const user = await testUser();
    // Better Auth saves the link with the site's database client.
    const insert = vi.spyOn(getDb(), "insert").mockImplementationOnce(() => {
      throw Object.assign(new Error("Connection refused"), {
        code: "ECONNREFUSED",
      });
    });
    const errorLog = spyOnErrorLog();
    try {
      await requestAndFinish(user.email);

      await expect(emailsTo(user.email)).resolves.toStrictEqual([]);
      expect(
        errorLog.mock.calls.map(([message]: readonly unknown[]) => message),
      ).toStrictEqual([
        "[app-error] database-unreachable in save sign-in link",
        "[email-error] retryable in send sign-in link",
      ]);
    } finally {
      insert.mockRestore();
      errorLog.mockRestore();
    }
  });
});
