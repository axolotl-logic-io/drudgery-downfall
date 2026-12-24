import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import {
  addSession,
  logIn,
} from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { click } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { MS_PER_DAY } from "@/constants/shared/time.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { SITE_COPY, SITE_PANEL_COPY } from "@/copy/shared/site.ts";
import { signInPath } from "@/server/features/accounts/local-path.ts";

const DAYS_SINCE_LAST_SIGN_IN = 31;

test.describe("an expired session", () => {
  test("pages lead to the sign-in page", async ({ account, page }) => {
    await logIn(page, account);
    const signedInAt = new Date(
      Date.now() - DAYS_SINCE_LAST_SIGN_IN * MS_PER_DAY,
    );
    await addSession(page, account, signedInAt);

    await test.step("an expired session stops background page prefetches", async () => {
      const response = await page.request.get("/grimoires", {
        headers: {
          rsc: "1",
          "next-router-prefetch": "1",
          "next-router-segment-prefetch": "/_tree",
        },
        maxRedirects: 0,
      });
      expect(response.status()).toBe(HTTP_STATUS.noContent);
      expect(await response.text()).toBe("");
    });

    await test.step("a page opened in the site shows the sign-in page", async () => {
      const grimoires = page
        .getByRole(...named("navigation", SITE_PANEL_COPY.placesLabel))
        .getByRole(...named("link", GRIMOIRES_PAGE_COPY.name));
      await click(grimoires);
      await expect(page).toHaveURL(signInPath("/grimoires"));
      await expect(
        page.getByRole(...named("region", SITE_COPY.breadcrumbs)),
      ).not.toHaveAttribute("aria-busy");
    });
  });
});
