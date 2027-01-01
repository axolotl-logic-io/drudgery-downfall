import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import { open } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";

test.describe("the site's addresses", () => {
  test("old addresses lead to the pages that replaced them", async ({ page, request }) => {
    await open(page, "/timer/setup");
    await expect(page).toHaveURL("/timer");
    await expect(
      page.getByText(
        t("timer.idle", {
          panel: t("timer.openPanel"),
          button: t("timer.start"),
        }),
      ),
    ).toBeVisible();

    const library = await request.get("/library?q=fox", { maxRedirects: 0 });
    expect(library.status()).toBe(HTTP_STATUS.permanentRedirect);
    expect(library.headers()).toHaveProperty("location", "/goals?q=fox");

    const goal = await request.get("/grimoires/a-goal?from=email", { maxRedirects: 0 });
    expect(goal.status()).toBe(HTTP_STATUS.permanentRedirect);
    expect(goal.headers()).toHaveProperty("location", "/goals/a-goal?from=email");

    const [badlands, monsters] = await Promise.all(
      ["/badlands", "/badlands/live"].map((path) => request.get(path, { maxRedirects: 0 })),
    );
    expect(badlands?.headers()).toHaveProperty("location", "/fight");
    expect(monsters?.headers()).toHaveProperty("location", "/fight/live");
  });

  test("an unknown address answers 404, with the site's header and panel", async ({
    account,
    page,
  }) => {
    await logIn(page, account);

    const missing = await open(page, "/no-such-page");

    expect(missing?.status()).toBe(HTTP_STATUS.notFound);
    await expect(
      page.getByRole("main").getByRole(...named("heading", t("problems.notFoundHeading"))),
    ).toBeVisible();
    await expect(page.getByRole("banner")).toContainText(t("sitePanel.placesLabel"));
  });
});
