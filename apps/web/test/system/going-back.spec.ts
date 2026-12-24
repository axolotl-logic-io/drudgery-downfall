// The browser's Back and Forward buttons across the signed-in site, which
// only the built site's App Router can show: its router cache, its
// redirects after a Server Action, the header slot, and choices kept in the
// address.

import { expect, type Page } from "@playwright/test";
import { HTTP_STATUS } from "@/constants/shared/http-status.ts";
import { ESSAY_COPY } from "@/copy/features/essays/essay.ts";
import {
  GRIMOIRE_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/copy/features/grimoires/grimoires.ts";
import { GRIMOIRES_PAGE_COPY } from "@/copy/features/grimoires/grimoires-page.ts";
import { HOME_COPY } from "@/copy/features/home/home.ts";
import { PROBLEMS_COPY } from "@/copy/shared/problems.ts";
import { SEARCH_COPY } from "@/copy/shared/search.ts";
import { SITE_COPY } from "@/copy/shared/site.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { essayPath } from "@/util/features/essays/essay-path.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import { named } from "../support/stable/named.ts";
import {
  click,
  open as openPage,
  press,
  revisit,
  settled,
} from "../support/stable/playwright.ts";
import { savedPassage } from "../support/test-database/data-test-kit.ts";

// Tab names, which end in their counts, and addresses the tests wait for.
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
  test("the trail band stays in step with the page on Back and Forward", {
    tag: "@navigation-context",
  }, async ({ account, page, testData }) => {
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
  test("going Back from a found grimoire brings the search back, and typing added no steps to Back", {
    tag: "@navigation-context",
  }, async ({ account, page, testData }) => {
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

test.describe("the Grimoires page", () => {
  test("lists a grimoire with no open tasks and starts with nothing pinned", async ({
    account,
    page,
    testData,
  }) => {
    const grimoire = await testData.grimoire("Garden");
    await logIn(page, account, "/grimoires");

    await expect(
      listedGrimoires(page).getByRole(...named("link", grimoire.name)),
    ).toBeVisible();
    await expect(
      page
        .getByRole(...named("region", GRIMOIRES_PAGE_COPY.pinned))
        .getByText(GRIMOIRES_PAGE_COPY.emptyPins),
    ).toBeVisible();
    await expect(
      page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open)),
    ).toBeVisible();
  });
});

test.describe("an address that names no grimoire", () => {
  test("going Back from a missing grimoire brings the Grimoires page back whole", {
    tag: "@navigation-context",
  }, async ({ account, page, testData }) => {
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

test.describe("a paragraph of an essay", () => {
  test("going Back to it from another page returns the caret to its place", {
    tag: "@navigation-context",
  }, async ({ account, page, testData }) => {
    const grimoire = await testData.grimoire("Delta history");
    const essay = await savedPassage(account.id, grimoire.id, {
      type: "essay",
      name: "River towns",
    });
    const address = { grimoireId: grimoire.id, essayId: essay.id };
    await saveParagraph(account.id, address, { text: "Levees held" });
    await logIn(page, account, essayPath(address));
    await click(page.getByRole(...named("link", "Levees held")));
    const field = page.getByRole(...named("textbox", ESSAY_COPY.paragraphText));
    await expect(field).toBeFocused();
    await press(field, "Home");
    await press(field, "ArrowRight");
    await click(page.getByRole(...named("link", HOME_COPY.headerLink)));
    await expectTrail(page, HOME_COPY.heading, []);

    await revisit(page, "back");
    await expect(field).toBeFocused();
    await page.keyboard.type("+");

    await expect(field).toHaveText("L+evees held");
  });
});
