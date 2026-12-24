import { describe, expect, type Mock, test, vi } from "vitest";
import { afterTasksDone } from "#tests/runners/vitest/server/shared/after-test-kit.ts";
import { testClientAddress } from "#tests/runners/vitest/server/shared/client-address-test-kit.ts";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { emailsTo } from "#tests/shared/outbox-files-test-kit.ts";
import { endRateLimitWindowsFor } from "#tests/shared/test-database/rate-limit-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { requestSignInLink } from "@/server/features/accounts/sign-in-links.ts";
import { getPool } from "@/server/shared/db/client.ts";

// Whether the query, as Drizzle sends it to the pool, saves a sign-in link.
function doesSaveLink(query: unknown): boolean {
  return (
    typeof query === "object" &&
    query !== null &&
    "text" in query &&
    String(query.text).startsWith('insert into "verifications"')
  );
}

// Fails each save of a sign-in link the way an unreachable database does.
// Better Auth saves links with its own Drizzle client, on the app's pool, so
// the pool refuses the query. Every other query still runs.
function refuseToSaveLinks(): Mock {
  const pool = getPool();
  const send: (...args: unknown[]) => unknown = pool.query.bind(pool);
  const query: Mock = vi.spyOn(pool, "query");
  return query.mockImplementation((...args: unknown[]) => {
    if (doesSaveLink(args[0])) {
      return Promise.reject(
        Object.assign(new Error("Connection refused"), {
          code: "ECONNREFUSED",
        }),
      );
    }
    return send(...args);
  });
}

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
    const query = refuseToSaveLinks();
    const errorLog = spyOnErrorLog();
    try {
      await requestAndFinish(user.email);

      await expect(emailsTo(user.email)).resolves.toStrictEqual([]);
      expect(
        errorLog.mock.calls.map(([message]: readonly unknown[]) => message),
      ).toStrictEqual([
        "[app-error] database-unreachable in emailSignInLink",
        "[email-error] retryable in emailSignInLink",
      ]);
    } finally {
      query.mockRestore();
      errorLog.mockRestore();
    }
  });
});
