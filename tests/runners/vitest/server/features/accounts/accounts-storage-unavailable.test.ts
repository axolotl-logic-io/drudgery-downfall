import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { spyOnErrorLog } from "#tests/runners/vitest/server/shared/error-log-test-kit.ts";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import { sessionCookies } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import {
  heldSessionCookie,
  restoreStorage,
  stubStorageDown,
} from "#tests/runners/vitest/server/shared/storage-down-test-kit.ts";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import {
  setNameAction,
  setTimeZoneAction,
} from "@/actions/features/accounts/settings-actions.ts";
import { userMessage } from "@/util/shared/app-error.ts";

// The action reads the request's headers, for the link's address and the
// rate limit's client; this replaces the setup file's mock, so it keeps the
// session kit's cookies.
vi.mock(import("next/headers"), async (importOriginal) => {
  const session = await import(
    "#tests/runners/vitest/server/shared/session-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    cookies: session.sessionCookies,
    headers: (): Promise<Headers> =>
      Promise.resolve(new Headers({ host: "localhost" })),
  };
});

describe("account actions while the database is unreachable", () => {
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

  test("saving a name or a time zone answers with the storage message", async () => {
    (await sessionCookies()).set(await heldSessionCookie());
    const refused = {
      kind: "error",
      message: userMessage("database-unreachable"),
    };

    await expect(
      setNameAction({ kind: "idle" }, formOf({ name: "Mabel" })),
    ).resolves.toStrictEqual(refused);
    await expect(
      setTimeZoneAction({ kind: "idle" }, formOf({ timeZone: "UTC" })),
    ).resolves.toStrictEqual(refused);
  });
});
