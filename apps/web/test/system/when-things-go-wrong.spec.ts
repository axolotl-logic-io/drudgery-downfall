import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
// An expired session: the signed-out access
// gate for a session that lapsed, which only the built site's proxy shows.

import { expect } from "@playwright/test";
import { HTTP_STATUS } from "@/shared/domain/http-status.ts";
import { SITE_COPY, SITE_PANEL_COPY } from "@/shared/presentation/copy/site.ts";
import { test } from "../support/playwright/fixtures.ts";
import { addSession, logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import { click, open } from "../support/stable/playwright.ts";
import { expectSignedInFor30Days, signInByLink } from "./sign-in-pages.ts";

const MS_PER_DAY = 86_400_000;
const DAYS_SINCE_LAST_SIGN_IN = 31;

test.describe("recovery from an expired session", () => {
  test("use_case_session_expired", { tag: "@feedback-recovery" }, async ({
    account,
    context,
    page,
  }) => {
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

    await test.step("every page shows the sign-in page", async () => {
      const quests = page
        .getByRole(...named("navigation", SITE_PANEL_COPY.placesLabel))
        .getByRole(...named("link", GRIMOIRES_PAGE_COPY.name));
      await click(quests);
      await expect(page).toHaveURL("/login");
      await expect(
        page.getByRole(...named("region", SITE_COPY.breadcrumbs)),
      ).not.toHaveAttribute("aria-busy");

      await open(page, `/missing/${crypto.randomUUID()}`, {
        destinationUrl: "/login",
      });
      await expect(page).toHaveURL("/login");
    });

    await test.step("signing in again lasts another 30 days", async () => {
      await signInByLink(page, account.email);

      await expectSignedInFor30Days(context);
      await open(page, "/grimoires");
      await expect(page).toHaveURL("/grimoires");
    });
  });
});
