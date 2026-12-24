import { expect, type Page } from "@playwright/test";
import {
  type NewDevice,
  test,
} from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  open,
  revisit,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { DARK_INK } from "#tests/runners/playwright/shared/theme-ink-test-kit.ts";
import { named } from "#tests/shared/stable/named.ts";
import { APPEARANCE_PREFERENCE_PATH } from "@/components/features/appearance/theme-choice.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { signInPath } from "@/server/features/accounts/local-path.ts";

// A page in another browser, signed in as account, at address.
async function anotherBrowser(
  newDevice: NewDevice,
  account: User,
  address: string,
): Promise<Page> {
  const other = await (await newDevice()).newPage();
  await logIn(other, account, address);
  return other;
}

// Settings at its security section, where both sign-out actions are visible.
const SECURITY_PATH = "/settings#security";

test.describe("signing out", () => {
  test("signing out ends only this browser's session", async ({
    account,
    newDevice,
    page,
  }) => {
    await logIn(page, account, SECURITY_PATH);
    const other = await anotherBrowser(newDevice, account, "/grimoires");

    await test.step("signing out shows the sign-in page", async () => {
      await click(page.getByRole(...named("button", ACCOUNT_COPY.signOut)));

      // A native form redirect inherits the current section anchor.
      const signInUrl = new URL("/login", page.url());
      await expect(page).toHaveURL(
        (url: URL): boolean =>
          url.origin === signInUrl.origin &&
          url.pathname === signInUrl.pathname &&
          url.search === signInUrl.search,
      );
    });

    await test.step("the other browser stays signed in", async () => {
      await revisit(other, "reload");

      await expect(other).toHaveURL("/grimoires");
    });
  });

  test("confirming Sign out everywhere ends both browsers' sessions", async ({
    account,
    newDevice,
    page,
  }) => {
    await logIn(page, account, SECURITY_PATH);
    const other = await anotherBrowser(newDevice, account, "/grimoires");

    await test.step("this browser shows the sign-in page", async () => {
      await click(
        page.getByRole(...named("button", ACCOUNT_COPY.signOutEverywhere)),
      );
      await click(
        page
          .getByRole(
            ...named("alertdialog", ACCOUNT_COPY.signOutEverywhereTitle),
          )
          .getByRole(...named("button", ACCOUNT_COPY.signOutEverywhere)),
      );

      await expect(page).toHaveURL("/login");
    });

    await test.step("the other browser shows the sign-in page at its next page", async () => {
      const signIn = signInPath("/settings");
      await open(other, "/settings", { destinationUrl: signIn });

      await expect(other).toHaveURL(signIn);
    });
  });

  test.describe("without JavaScript", () => {
    test("signing out works and keeps the saved theme", async ({
      account,
      newDevice,
    }) => {
      const device = await newDevice({ javaScriptEnabled: false });
      const page = await device.newPage();
      await logIn(page, account, "/settings", { state: "server" });
      const { origin } = new URL(page.url());
      const preference = await device.request.put(
        `${origin}${APPEARANCE_PREFERENCE_PATH}`,
        { headers: { origin }, data: { theme: "dark" } },
      );
      await expect(preference).toBeOK();
      await click(page.getByRole(...named("button", ACCOUNT_COPY.signOut)), {
        state: "server",
      });
      await expect(page).toHaveURL("/login");
      await expect(page.getByRole("main")).toHaveCSS("color", DARK_INK);
      await open(page, "/settings", { state: "server" });
      await expect(page).toHaveURL(signInPath("/settings"));
    });
  });
});
