// Where a visitor whose session has ended goes from a private page: the
// sign-in page, whose address names the page, so signing in leads back.

import { beforeEach, describe, expect, test, vi } from "vitest";
import { setNameAction } from "@/actions/features/accounts/profile-actions.ts";
import {
  PAGE_ADDRESS_HEADER,
  SIGN_IN_PATH,
} from "@/constants/shared/routes.ts";
import { requireUser } from "@/server/features/accounts/current-user.ts";
import { testUser } from "../../support/test-database/user-test-kit.ts";
import { formOf } from "../test-database/form-test-kit.ts";
import { expectRedirect } from "../test-database/navigation-test-kit.ts";
import { lapsed } from "../test-database/session-test-kit.ts";

const request = vi.hoisted(() => ({ headers: new Headers() }));
// This replaces the setup file's mock, so it keeps the session kit's cookies.
vi.mock(import("next/headers"), async (importOriginal) => {
  const { sessionCookies } = await import(
    "../test-database/session-test-kit.ts"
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

    await expect(
      expectRedirect(() => requireUser(), SIGN_IN_PATH, { next: "/settings" }),
    ).resolves.toBeUndefined();
  });

  test("sends a Server Action's page there too", async () => {
    cameFor("/profile");

    await expect(
      expectRedirect(
        () => setNameAction({ kind: "idle" }, formOf({ name: "Mabel" })),
        SIGN_IN_PATH,
        { next: "/profile" },
      ),
    ).resolves.toBeUndefined();
  });

  test.each(["/", "//evil.example", "/api/zotero", "/login/link?token=secret"])(
    "names no destination for %s",
    async (address) => {
      cameFor(address);

      await expect(
        expectRedirect(() => requireUser(), SIGN_IN_PATH),
      ).resolves.toBeUndefined();
    },
  );
});
