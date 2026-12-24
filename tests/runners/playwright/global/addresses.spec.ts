import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { open } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { named } from "#tests/shared/stable/named.ts";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { TIMER_COPY } from "@/copy/features/timer/timer.ts";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { SITE_PANEL_COPY } from "@/copy/shared/site.ts";

test.describe("the site's addresses", () => {
  test("old addresses lead to the pages that replaced them", async ({
    page,
    request,
  }) => {
    await open(page, "/timer/setup");
    await expect(page).toHaveURL("/timer");
    await expect(page.getByText(TIMER_COPY.idle)).toBeVisible();

    const library = await request.get("/library?q=fox", { maxRedirects: 0 });
    expect(library.status()).toBe(HTTP_STATUS.permanentRedirect);
    expect(library.headers()).toHaveProperty("location", "/grimoires?q=fox");
  });

  test("an unknown address answers 404, with the site's header and panel", async ({
    account,
    page,
  }) => {
    await logIn(page, account);

    const missing = await open(page, "/no-such-page");

    expect(missing?.status()).toBe(HTTP_STATUS.notFound);
    await expect(
      page
        .getByRole("main")
        .getByRole(...named("heading", PROBLEMS_COPY.notFoundHeading)),
    ).toBeVisible();
    await expect(page.getByRole("banner")).toContainText(
      SITE_PANEL_COPY.placesLabel,
    );
  });
});
