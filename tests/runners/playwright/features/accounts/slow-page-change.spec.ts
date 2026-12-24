import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { sitePanel } from "#tests/runners/playwright/shared/parts/site-panel/playwright.ts";
import {
  click,
  open,
  press,
  reduceMotion,
  revisit,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { LOGIN_COPY } from "@/copy/features/accounts/login.ts";
import { SIGNUP_COPY } from "@/copy/features/accounts/signup.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import { holdPageResponse } from "./hold-page-response-test-kit.ts";

const SIGNUP_REQUEST = /\/signup(?:\?|$)/u;

test.describe("navigation between sign-in and sign-up", () => {
  test("the sign-in page stays, marked as loading, until the sign-up page arrives", async ({
    page,
  }) => {
    const signUp = page.getByRole(...named("link", LOGIN_COPY.signUpLink));
    const band = page.getByRole(...named("region", SITE_COPY.breadcrumbs));
    const status = page.getByRole("banner").getByRole("status");
    const signInIntro = page.getByText(LOGIN_COPY.intro);
    const signUpIntro = page.getByText(SIGNUP_COPY.intro);
    await holdPageResponse(
      page,
      SIGNUP_REQUEST,
      async ({ start: startNavigation, release }) => {
        await open(page, "/login");
        await startNavigation(() => click(signUp, { state: "pending" }));
        await expect(signInIntro).toBeVisible();
        await expect(signUpIntro).toHaveCount(0);
        await expect(band).toHaveAttribute("aria-busy", "true");
        await expect(status).toHaveText(SITE_COPY.loading);
        expect(
          await status.evaluate(
            (node) => node.getAnimations({ subtree: true }).length,
          ),
        ).toBeGreaterThan(0);

        await reduceMotion(page);
        expect(
          await status.evaluate(
            (node) => node.getAnimations({ subtree: true }).length,
          ),
        ).toBe(0);
        expect(
          await status.evaluate(
            (node) => getComputedStyle(node, "::after").content,
          ),
        ).toBe('""');

        const openPanel = sitePanel.trigger(band);
        await press(openPanel, "Enter");
        const closePanel = sitePanel.closeButton(page);
        await expect(closePanel).toBeFocused();
        await press(closePanel, "Escape");
        await expect(openPanel).toBeFocused();

        release();
        await expect(signUpIntro).toBeVisible();
        await expect(signInIntro).toBeHidden();
        await expect(band).not.toHaveAttribute("aria-busy");
        await expect(status).toBeEmpty();
      },
    );

    await revisit(page, "back");
    await expect(signInIntro).toBeVisible();
    await expect(band).not.toHaveAttribute("aria-busy");

    await revisit(page, "forward");
    await expect(signUpIntro).toBeVisible();
    await expect(band).not.toHaveAttribute("aria-busy");
  });
});
