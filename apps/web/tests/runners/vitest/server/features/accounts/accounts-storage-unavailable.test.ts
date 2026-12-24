import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
  vi,
} from "vitest";
import { setNameAction } from "@/actions/features/accounts/profile-actions.ts";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import { setTimeZoneAction } from "@/actions/features/accounts/settings-actions.ts";
import { userMessage } from "@/util/shared/app-error.ts";
import { spyOnErrorLog } from "../../shared/error-log-test-kit.ts";
import { formOf } from "../../shared/form-test-kit.ts";
import { sessionCookies } from "../../shared/session-test-kit.ts";
import {
  heldSessionCookie,
  restoreStorage,
  stubStorageDown,
} from "../../shared/storage-down-test-kit.ts";

// The action reads the request's headers, for the link's address and the
// rate limit's client; this replaces the setup file's mock, so it keeps the
// session kit's cookies.
vi.mock(import("next/headers"), async (importOriginal) => {
  const session = await import("../../shared/session-test-kit.ts");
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
