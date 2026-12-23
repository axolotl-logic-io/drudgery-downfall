// Storage outages, for the sign-in form: with the database unreachable, asking for a sign-in
// link answers with the database-unreachable case's message, which the form
// shows. The pages' part is
// test/component-integration/app/grimoires/storage-unavailable.server.test.ts's.

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link.ts";
import { userMessage } from "@/util/shared/app-error.ts";
import { spyOnErrorLog } from "../../errors/error-log-spy.ts";
import { formOf } from "../../test-database/form-test-kit.ts";
import {
  restoreStorage,
  stubStorageDown,
} from "../../test-database/storage-down-test-kit.ts";

// The action reads the request's headers, for the link's address and the
// rate limit's client; this replaces the setup file's mock, so it keeps the
// session kit's cookies.
vi.mock(import("next/headers"), async (importOriginal) => {
  const { sessionCookies } = await import(
    "../../test-database/session-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    cookies: sessionCookies,
    headers: (): Promise<Headers> =>
      Promise.resolve(new Headers({ host: "localhost" })),
  };
});

describe("storage unavailability", () => {
  beforeAll(() => {
    stubStorageDown();
  });

  // Failures are logged; the test reads what the action answered instead.
  beforeEach(() => {
    spyOnErrorLog();
  });

  afterAll(() => {
    restoreStorage();
  });

  describe("use_case_storage_unavailable", () => {
    test("asking for a sign-in link answers with the storage message", async () => {
      const email = `storage-down-${crypto.randomUUID()}@example.test`;

      await expect(
        requestSignInLinkAction({ kind: "idle" }, formOf({ email })),
      ).resolves.toStrictEqual({
        kind: "error",
        message: userMessage("database-unreachable"),
        email,
      });
    });
  });
});
