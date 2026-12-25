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
import { t } from "#tests/shared/site-text.ts";
import { requestSignInLinkAction } from "@/actions/features/accounts/request-sign-in-link-action.ts";
import {
  setNameAction,
  setTimeZoneAction,
} from "@/actions/features/accounts/settings-actions.ts";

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
      message: t("problems.cases.database-unreachable"),
      email,
    });
  });

  test("saving a name or a time zone answers with the storage message", async () => {
    (await sessionCookies()).set(await heldSessionCookie());
    const refused = {
      kind: "error",
      message: t("problems.cases.database-unreachable"),
    };

    await expect(
      setNameAction({ kind: "idle" }, formOf({ name: "Mabel" })),
    ).resolves.toStrictEqual(refused);
    await expect(
      setTimeZoneAction({ kind: "idle" }, formOf({ timeZone: "UTC" })),
    ).resolves.toStrictEqual(refused);
  });
});
