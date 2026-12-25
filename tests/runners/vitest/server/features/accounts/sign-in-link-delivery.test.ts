import { describe, expect, test } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { testClientAddress } from "#tests/runners/vitest/server/shared/client-address-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { failStatements } from "#tests/runners/vitest/server/shared/statement-test-kit.ts";
import { emailsTo } from "#tests/shared/outbox-files-test-kit.ts";
import { endRateLimitWindowsFor } from "#tests/shared/test-database/rate-limit-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { requestSignInLink } from "@/server/features/accounts/sign-in-links.ts";

const SAVE_LINK = /^insert into "verifications"/u;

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

describe("sign-in link delivery", () => {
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
    failStatements(SAVE_LINK);
    const errorLog = spyOnErrorLog();
    await requestAndFinish(user.email);

    await expect(emailsTo(user.email)).resolves.toStrictEqual([]);
    expect(
      errorLog.mock.calls.map(([message]: readonly unknown[]) => message),
    ).toStrictEqual(["[email-error] retryable in emailSignInLink"]);
  });
});
