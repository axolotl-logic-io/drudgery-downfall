import { beforeEach, describe, expect, test, vi } from "vitest";
import { formOf } from "#tests/runners/vitest/server/shared/form-test-kit.ts";
import {
  expectRedirect,
  redirectOf,
} from "#tests/runners/vitest/server/shared/navigation-test-kit.ts";
import { lapsed } from "#tests/runners/vitest/server/shared/session-test-kit.ts";
import { emailedLoginToken } from "#tests/runners/vitest/server/shared/sign-in-link-test-kit.ts";
import { testData } from "#tests/shared/test-database/data-test-kit.ts";
import { testUser } from "#tests/shared/test-database/user-test-kit.ts";
import { continueSignInAction } from "@/actions/features/accounts/continue-sign-in-action.ts";
import { setNameAction } from "@/actions/features/accounts/settings-actions.ts";
import {
  HOME_PATH,
  PAGE_ADDRESS_HEADER,
  SIGN_IN_PATH,
} from "@/constants/shared/routes.ts";
import {
  currentUser,
  requireUser,
} from "@/server/features/accounts/current-user.ts";

const SIGN_IN_TO_SETTINGS = `${SIGN_IN_PATH}?next=%2Fsettings`;

const request = vi.hoisted(() => ({ headers: new Headers() }));
// This replaces the setup file's mock, so it keeps the session kit's cookies.
vi.mock(import("next/headers"), async (importOriginal) => {
  const { sessionCookies } = await import(
    "#tests/runners/vitest/server/shared/session-test-kit.ts"
  );
  return {
    ...(await importOriginal()),
    cookies: sessionCookies,
    headers: (): Promise<Headers> => Promise.resolve(request.headers),
  };
});

// The request came for address, as the proxy tells it.
function cameFor(address: string): void {
  request.headers = new Headers({ [PAGE_ADDRESS_HEADER]: address });
}

describe("a page opened after the session ended", () => {
  beforeEach(async () => {
    await lapsed(await testUser());
  });

  test("leads to sign-in that comes back to it", async () => {
    cameFor("/settings?token=secret");

    await expect(redirectOf(() => requireUser())).resolves.toBe(
      SIGN_IN_TO_SETTINGS,
    );
  });

  test("sends a Server Action's page there too", async () => {
    cameFor("/settings");

    await expect(
      redirectOf(() =>
        setNameAction({ kind: "idle" }, formOf({ name: "Mabel" })),
      ),
    ).resolves.toBe(SIGN_IN_TO_SETTINGS);
  });

  test("names no destination for an unsafe address", async () => {
    cameFor("//evil.example");

    await expect(redirectOf(() => requireUser())).resolves.toBe(SIGN_IN_PATH);
  });
});

describe("continuing from a sign-in link", () => {
  test.for([
    { destination: "no destination", fields: {} },
    { destination: "an unsafe one", fields: { next: "//evil.example" } },
  ])("opens Home when the form names $destination", async ({ fields }) => {
    const user = await testUser();
    const form = formOf({
      ...fields,
      token: await emailedLoginToken(user.email),
    });
    await expectRedirect(() => continueSignInAction(form), HOME_PATH);

    expect((await currentUser())?.id).toBe(user.id);
  });

  test("opens the page the form names", async () => {
    const user = await testUser();
    const grimoire = await testData(user).grimoire();
    const destination = `/grimoires/${grimoire.id}`;
    const form = formOf({
      token: await emailedLoginToken(user.email),
      next: destination,
    });
    await expectRedirect(() => continueSignInAction(form), destination);

    expect((await currentUser())?.id).toBe(user.id);
  });
});
