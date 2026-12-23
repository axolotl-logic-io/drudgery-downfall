// Signing out of one browser or of every one, from
// Settings, and saving a name on Profile. Another browser is one from newDevice, which shares
// nothing with the test's. The Settings page has its own browser tests in
// test/component-integration/app/settings/.

import { expect, type Locator, type Page } from "@playwright/test";
import { APPEARANCE_PREFERENCE_PATH } from "@/components/features/appearance/theme-choice.ts";
import { HOME_PATH } from "@/constants/shared/routes.ts";
import { ACCOUNT_COPY } from "@/copy/features/accounts/account.ts";
import { LINK_PAGE_COPY } from "@/copy/features/accounts/login.ts";
import type { User } from "@/domain/features/accounts/user.ts";
import { signInPath } from "@/server/features/accounts/local-path.ts";
import { type NewDevice, test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, fill, open, revisit } from "../support/stable/playwright.ts";
import { newSignInLink, signInByLink } from "./sign-in-pages-test-kit.ts";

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

// Opens Settings at its security section.
async function openSecurity(page: Page): Promise<void> {
  await open(page, SECURITY_PATH);
}

test("a saved name replaces the open form, without a reload", async ({
  account,
  page,
}) => {
  await logIn(page, account, "/profile");
  const field = page.getByRole(...named("textbox", ACCOUNT_COPY.nameLabel));
  await fill(field, "Waddles");
  await click(page.getByRole(...named("button", ACCOUNT_COPY.saveName)));

  await expect(page.getByRole(...named("heading", "Waddles"))).toBeVisible();
  await expect(field).toHaveCount(0);
});

test.describe("account sessions", () => {
  test("signing out ends only this browser's session, and a recent sign-in link still works", async ({
    account,
    newDevice,
    page,
  }) => {
    const link = await newSignInLink(page, account.email);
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

    await test.step("every page in this browser shows the sign-in page", async () => {
      await open(page, "/grimoires", {
        destinationUrl: signInPath("/grimoires"),
      });
      await expect(page).toHaveURL(signInPath("/grimoires"));
      await open(page, "/settings", {
        destinationUrl: signInPath("/settings"),
      });
      await expect(page).toHaveURL(signInPath("/settings"));
    });

    await test.step("her other browser stays signed in", async () => {
      await revisit(other, "reload");

      await expect(other).toHaveURL("/grimoires");
    });

    await test.step("a link from the last 30 minutes still signs her in", async () => {
      await open(page, link);
      await click(page.getByRole(...named("button", LINK_PAGE_COPY.continue)));

      await expect(page).toHaveURL(HOME_PATH);
      await open(page, "/settings");
      await expect(page).toHaveURL("/settings");
    });
  });

  // The dialog Sign out everywhere opens, to confirm.
  function signOutEverywhereDialog(page: Page): Locator {
    return page.getByRole(
      ...named("alertdialog", ACCOUNT_COPY.signOutEverywhereTitle),
    );
  }

  // In Settings, presses Sign out everywhere, and checks the dialog
  // says what it does before she answers it with answer.
  async function answerSignOutEverywhere(
    page: Page,
    answer: string,
  ): Promise<void> {
    const dialog = signOutEverywhereDialog(page);
    const trigger = page.getByRole(
      ...named("button", ACCOUNT_COPY.signOutEverywhere),
    );
    await click(trigger);
    await expect(dialog).toHaveAccessibleDescription(
      ACCOUNT_COPY.signOutEverywhereDescription,
    );
    await click(dialog.getByRole(...named("button", answer)));
  }

  test("confirming Sign out everywhere ends both browsers' sessions and an earlier sign-in link", async ({
    account,
    newDevice,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire();
    const link = await newSignInLink(page, account.email);
    await logIn(page, account, SECURITY_PATH);
    const other = await anotherBrowser(
      newDevice,
      account,
      `/grimoires/${grimoire.id}`,
    );

    await test.step("cancelling changes nothing", async () => {
      await answerSignOutEverywhere(page, ACCOUNT_COPY.cancel);

      await expect(signOutEverywhereDialog(page)).toBeHidden();
      await revisit(page, "reload");
      await expect(page).toHaveURL(SECURITY_PATH);
      await openSecurity(page);
    });

    await test.step("once she confirms, this browser shows the sign-in page", async () => {
      await answerSignOutEverywhere(page, ACCOUNT_COPY.signOutEverywhere);

      await expect(page).toHaveURL("/login");
    });

    await test.step("the other browser shows the sign-in page at its next page", async () => {
      const signIn = signInPath("/grimoires");
      await open(other, "/grimoires", { destinationUrl: signIn });

      await expect(other).toHaveURL(signIn);
    });

    await test.step("a link sent before no longer signs her in", async () => {
      await open(page, link);

      await expect(page.getByText(LINK_PAGE_COPY.expired)).toBeVisible();
      await expect(
        page.getByRole(...named("button", LINK_PAGE_COPY.continue)),
      ).toHaveCount(0);
    });

    await test.step("a new link signs her in as usual", async () => {
      await signInByLink(page, account.email);

      await open(page, "/settings");
      await expect(page).toHaveURL("/settings");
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
        { headers: { origin }, data: { theme: "espresso-leather" } },
      );
      await expect(preference).toBeOK();
      await click(page.getByRole(...named("button", ACCOUNT_COPY.signOut)), {
        state: "server",
      });
      await expect(page).toHaveURL("/login");
      await expect(page.getByRole("main")).toHaveCSS(
        "color",
        "rgb(246, 228, 192)",
      );
      await open(page, "/settings", { state: "server" });
      await expect(page).toHaveURL(signInPath("/settings"));
    });
  });
});
