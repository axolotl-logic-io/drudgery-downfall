import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { sitePanel } from "#tests/runners/playwright/shared/parts/site-panel/playwright.ts";
import {
  click,
  open,
  press,
  revisit,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { SIGNUP_COPY } from "@/copy/features/accounts/signup.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";

const SIGN_IN_REQUEST = /\/login(?:\?|$)/u;

test.describe("navigation between sign-in and sign-up", () => {
  test("the sign-up page stays, marked as loading, until the sign-in page arrives", async ({
    page,
    holdRequests,
  }) => {
    const signIn = page.getByRole(...named("link", SIGNUP_COPY.signInLink));
    const band = page.getByRole(...named("region", SITE_COPY.breadcrumbs));
    const status = page.getByRole("banner").getByRole("status");
    const signInIntro = page.getByText(LOGIN_COPY.intro);
    const signUpIntro = page.getByText(SIGNUP_COPY.intro);
    const releaseSignIn = await holdRequests(SIGN_IN_REQUEST);
    await open(page, "/signup");
    await click(signIn);
    await expect(band).toHaveAttribute("aria-busy", "true");
    await expect(status).toHaveText(SITE_COPY.loading);
    await expect(signUpIntro).toBeVisible();
    await expect(signInIntro).toHaveCount(0);

    const openPanel = sitePanel.trigger(band);
    await press(openPanel, "Enter");
    const closePanel = sitePanel.closeButton(page);
    await expect(closePanel).toBeFocused();
    await press(closePanel, "Escape");
    await expect(openPanel).toBeFocused();

    releaseSignIn();
    await expect(signInIntro).toBeVisible();
    await expect(signUpIntro).toBeHidden();
    await expect(band).not.toHaveAttribute("aria-busy");
    await expect(status).toBeEmpty();
    await expect(
      page.getByRole(...named("link", LOGIN_COPY.signUpLink)),
    ).toHaveCount(0);

    await revisit(page, "back");
    await expect(signUpIntro).toBeVisible();
    await expect(band).not.toHaveAttribute("aria-busy");

    await revisit(page, "forward");
    await expect(signInIntro).toBeVisible();
    await expect(band).not.toHaveAttribute("aria-busy");
  });
});
