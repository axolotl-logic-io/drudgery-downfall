import { expect, type Page } from "@playwright/test";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { GRIMOIRE_COPY } from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { SEARCH_COPY } from "@/copy/shared/search.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import { named } from "../../../shared/stable/named.ts";
import { test } from "../shared/fixtures.ts";
import { logIn } from "../shared/log-in-test-kit.ts";
import {
  click,
  open as openPage,
  revisit,
  settled,
} from "../shared/stable/playwright.ts";

const GARD_SEARCH = /[?&]q=Gard(?:&|$)/u;

// The trail band's heading, which names the page.
function trailHeading(page: Page): ReturnType<Page["getByRole"]> {
  return page
    .getByRole(...named("region", SITE_COPY.breadcrumbs))
    .getByRole("heading", { level: 1 });
}

// Checks the trail band names the page heading, under the parents given.
async function expectTrail(
  page: Page,
  heading: string,
  parents: readonly string[],
): Promise<void> {
  await expect(trailHeading(page)).toHaveText(heading);
  const links = page
    .getByRole(...named("navigation", SITE_COPY.breadcrumbs))
    .getByRole("link");
  await expect(links).toHaveText([...parents]);
}

// The grimoire rows in the finder.
function listedGrimoires(page: Page): ReturnType<Page["getByRole"]> {
  return page.getByRole(...named("region", GRIMOIRES_PAGE_COPY.all));
}

test.describe("the browser's Back and Forward buttons", () => {
  test("the trail band stays in step with the page on Back and Forward", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Garden");
    await testData.task(grimoire, "Order seeds");
    await logIn(page, account);
    const settings = page
      .getByRole("banner")
      .getByRole(...named("button", GRIMOIRE_COPY.settings));

    await test.step("going forward through the site", async () => {
      await click(page.getByRole(...named("link", GRIMOIRES_PAGE_COPY.name)));
      await expectTrail(page, GRIMOIRES_PAGE_COPY.name, [HOME_COPY.headerLink]);
      const garden = listedGrimoires(page).getByRole(
        ...named("link", "Garden"),
      );
      await settled(page, {
        destination: garden,
        title: GRIMOIRES_PAGE_COPY.title,
      });
      await click(garden);
      await expectTrail(page, "Garden", [
        HOME_COPY.headerLink,
        GRIMOIRES_PAGE_COPY.name,
      ]);
      await expect(settings).toBeVisible();
      await click(page.getByRole(...named("link", HOME_COPY.headerLink)));
      await expectTrail(page, HOME_COPY.heading, []);
      await expect(settings).toHaveCount(0);
    });

    await test.step("going back walks the trail band back", async () => {
      await revisit(page, "back");
      await expectTrail(page, "Garden", [
        HOME_COPY.headerLink,
        GRIMOIRES_PAGE_COPY.name,
      ]);
      await expect(settings).toBeVisible();
      await revisit(page, "back");
      await expectTrail(page, GRIMOIRES_PAGE_COPY.name, [HOME_COPY.headerLink]);
      await expect(settings).toHaveCount(0);
    });

    await test.step("going forward walks it forward again", async () => {
      await revisit(page, "forward");
      await expectTrail(page, "Garden", [
        HOME_COPY.headerLink,
        GRIMOIRES_PAGE_COPY.name,
      ]);
      await expect(settings).toBeVisible();
      await revisit(page, "forward");
      await expectTrail(page, HOME_COPY.heading, []);
    });

    await expect(page).toHaveURL("/");
  });
});

test.describe("a search on the Grimoires page", () => {
  test("going Back from a found grimoire brings the search back, and typing added no steps to Back", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Garden");
    await logIn(page, account);
    await click(page.getByRole(...named("link", GRIMOIRES_PAGE_COPY.name)));
    const search = page.getByRole(
      ...named("searchbox", GRIMOIRES_PAGE_COPY.search),
    );
    await search.pressSequentially("Gard");
    await expect(page).toHaveURL(GARD_SEARCH);

    await click(page.getByRole(...named("link", grimoire.name)));
    await expectTrail(page, grimoire.name, [
      HOME_COPY.headerLink,
      GRIMOIRES_PAGE_COPY.name,
    ]);
    await revisit(page, "back");

    await expect(page).toHaveURL(GARD_SEARCH);
    await expect(search).toHaveValue("Gard");
    const found = page.getByRole(...named("link", grimoire.name));
    await expect(found).toBeVisible();
    await click(page.getByRole(...named("button", SEARCH_COPY.clear)));
    await expect(listedGrimoires(page)).toBeVisible();
    await expect(page).toHaveURL("/grimoires");

    await revisit(page, "back");
    await expectTrail(page, HOME_COPY.heading, []);
  });
});

test.describe("an address that names no grimoire", () => {
  test("going Back from a missing grimoire brings the Grimoires page back whole", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Garden");
    await testData.task(grimoire, "Order seeds");
    await logIn(page, account);
    await click(page.getByRole(...named("link", GRIMOIRES_PAGE_COPY.name)));
    await expectTrail(page, GRIMOIRES_PAGE_COPY.name, [HOME_COPY.headerLink]);
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Garden")),
    ).toBeVisible();
    const response = await openPage(page, "/grimoires/no-such-grimoire");
    expect(response?.status()).toBe(HTTP_STATUS.ok);
    await expect(
      page.getByRole(...named("heading", PROBLEMS_COPY.notFoundHeading)),
    ).toBeVisible();

    await revisit(page, "back");

    await expectTrail(page, GRIMOIRES_PAGE_COPY.name, [HOME_COPY.headerLink]);
    await expect(
      page.getByRole(...named("heading", PROBLEMS_COPY.notFoundHeading)),
    ).toHaveCount(0);
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Garden")),
    ).toBeVisible();
  });
});
