import { expect } from "@playwright/test";
import { HTTP_STATUS } from "@/shared/domain/http-status.ts";
import { LOGIN_COPY } from "@/shared/presentation/copy/login.ts";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";
import { SITE_COPY, SITE_PANEL_COPY } from "@/shared/presentation/copy/site.ts";
import { test } from "../support/playwright/fixtures.ts";
import { named } from "../support/stable/named.ts";
import { open } from "../support/stable/playwright.ts";
import { signInByLink } from "./sign-in-pages.ts";

test.describe("site access", () => {
  test("use_case_visit_signed_out", { tag: "@navigation-context" }, async ({
    page,
    request,
  }) => {
    await test.step("a page shows the sign-in page instead", async () => {
      await open(page, "/", { destinationUrl: "/login" });

      await expect(page).toHaveURL("/login");
      await expect(
        page.getByRole(...named("heading", SITE_COPY.name, { level: 1 })),
      ).toBeVisible();
    });

    await test.step("so does an address that doesn't exist", async () => {
      await open(page, "/no-such-page", { destinationUrl: "/login" });

      await expect(page).toHaveURL("/login");
    });

    await test.step("the old Library address leads to Grimoires", async () => {
      const response = await request.get("/library?q=fox", {
        maxRedirects: 0,
      });

      expect(response.status()).toBe(HTTP_STATUS.permanentRedirect);
      expect(response.headers()).toHaveProperty("location", "/grimoires?q=fox");
    });

    await test.step("the retired API address is unavailable", async () => {
      const response = await request.get("/api/v1/me");

      expect(response.status()).toBe(HTTP_STATUS.notFound);
    });
  });

  test("use_case_return_signed_in", {
    tag: ["@navigation-context", "@cross-browser"],
  }, async ({ account, context, page, testData }) => {
    const grimoire = await testData.quest();
    await signInByLink(page, account.email);
    await page.close();

    await test.step("a bookmarked grimoire opens without signing in again", async () => {
      const later = await context.newPage();
      await open(later, `/grimoires/${grimoire.id}`);
      await expect(later).toHaveURL(`/grimoires/${grimoire.id}`);
      await expect(later.getByRole("main")).not.toBeEmpty();
      await expect(
        later.getByRole(...named("region", SITE_COPY.breadcrumbs)),
      ).not.toHaveAttribute("aria-busy");
      await expect(
        later.getByRole(...named("heading", grimoire.name, { level: 1 })),
      ).toBeVisible();
      await expect(
        later.getByRole(...named("textbox", LOGIN_COPY.emailLabel)),
      ).toHaveCount(0);

      const missing = await open(later, "/no-such-page");
      expect(missing?.status()).toBe(HTTP_STATUS.notFound);
      await expect(
        later
          .getByRole("main")
          .getByRole(...named("heading", PROBLEMS_COPY.notFoundHeading)),
      ).toBeVisible();
      await expect(later.getByRole("banner")).toContainText(
        SITE_PANEL_COPY.placesLabel,
      );
    });

    await test.step("retired quest addresses return 404", async () => {
      const responses = await Promise.all(
        ["/quests", `/quests/${grimoire.id}`].map((path) =>
          context.request.get(path, { maxRedirects: 0 }),
        ),
      );
      expect(responses.map((response) => response.status())).toStrictEqual([
        HTTP_STATUS.notFound,
        HTTP_STATUS.notFound,
      ]);
    });
  });
});
