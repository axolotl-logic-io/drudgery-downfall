import { expect } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { sitePanel } from "#tests/runners/playwright/shared/parts/site-panel/playwright.ts";
import { click, open, press, revisit } from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";

const SIGN_IN_REQUEST = /\/login(?:\?|$)/u;

test.describe("navigation to the sign-in page", () => {
  test("the page before it stays, marked as loading, until the sign-in page arrives", async ({
    page,
    holdRequests,
  }) => {
    const band = page.getByRole(...named("region", t("site.breadcrumbs")));
    const status = page.getByRole("banner").getByRole("status");
    const signInIntro = page.getByText(t("login.intro"));
    const credits = page.getByRole(...named("heading", t("credits.heading"), { level: 1 }));
    const releaseSignIn = await holdRequests(SIGN_IN_REQUEST);
    await open(page, "/credits");
    const places = await sitePanel.open(page);
    await click(places.getByRole(...named("link", t("login.title"))));
    await expect(band).toHaveAttribute("aria-busy", "true");
    await expect(status).toHaveText(t("site.loading"));
    await expect(credits).toBeVisible();
    await expect(signInIntro).toHaveCount(0);

    const openPanel = sitePanel.trigger(band);
    await press(openPanel, "Enter");
    const closePanel = sitePanel.closeButton(page);
    await expect(closePanel).toBeFocused();
    await press(closePanel, "Escape");
    await expect(openPanel).toBeFocused();

    releaseSignIn();
    await expect(signInIntro).toBeVisible();
    await expect(credits).toBeHidden();
    await expect(band).not.toHaveAttribute("aria-busy");
    await expect(status).toBeEmpty();
    await expect(places).toBeHidden();

    await revisit(page, "back");
    await expect(credits).toBeVisible();
    await expect(band).not.toHaveAttribute("aria-busy");

    await revisit(page, "forward");
    await expect(signInIntro).toBeVisible();
    await expect(band).not.toHaveAttribute("aria-busy");
  });
});
