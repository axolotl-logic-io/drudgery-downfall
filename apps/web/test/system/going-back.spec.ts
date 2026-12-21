import { GRIMOIRES_PAGE_COPY } from "@/shared/presentation/copy/grimoires-page.ts";
import { SITE_COPY } from "@/shared/presentation/copy/site.ts";
import { named } from "../support/stable/named.ts";
// The browser's Back and Forward buttons across the signed-in site, which
// only the built site's App Router can show: its router cache, its
// redirects after a Server Action, the header slot, and choices kept in the
// address. Each test is grouped under the use case whose pages it goes back
// through.

import { expect, type Page } from "@playwright/test";
import { HTTP_STATUS } from "@/shared/domain/http-status.ts";
import {
  GRIMOIRE_COPY,
  NEW_GRIMOIRE_COPY,
} from "@/shared/presentation/copy/grimoires.ts";
import { HOME_COPY } from "@/shared/presentation/copy/home.ts";
import { PROBLEMS_COPY } from "@/shared/presentation/copy/problems.ts";
import { SEARCH_COPY } from "@/shared/presentation/copy/search.ts";
import { test } from "../support/playwright/fixtures.ts";
import { logIn } from "../support/playwright/log-in.ts";
import {
  click,
  open as openPage,
  revisit,
  settled,
} from "../support/stable/playwright.ts";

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

// The quest rows in the finder.
function listedGrimoires(page: Page): ReturnType<Page["getByRole"]> {
  return page.getByRole(...named("region", GRIMOIRES_PAGE_COPY.all));
}

test.describe("use_case_open_grimoire", () => {
  test("choosing Back and Forward keep the trail band in step with the page", {
    tag: ["@navigation-context", "@cross-browser"],
  }, async ({ account, page, testData }) => {
    const quest = await testData.quest("Garden");
    await testData.task(quest, "Order seeds");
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

    await test.step("Back walks the trail band back", async () => {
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

    await test.step("Forward walks it forward again", async () => {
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

test.describe("use_case_find_grimoire", () => {
  test("going Back from a found quest brings the search back, and typing added no steps to Back", {
    tag: ["@navigation-context", "@cross-browser"],
  }, async ({ account, page, testData }) => {
    const quest = await testData.quest("Garden");
    await logIn(page, account);
    await click(page.getByRole(...named("link", GRIMOIRES_PAGE_COPY.name)));
    const search = page.getByRole(
      ...named("searchbox", GRIMOIRES_PAGE_COPY.search),
    );
    await search.pressSequentially("Gard");
    await expect(page).toHaveURL(GARD_SEARCH);

    await click(page.getByRole(...named("link", quest.name)));
    await expectTrail(page, quest.name, [
      HOME_COPY.headerLink,
      GRIMOIRES_PAGE_COPY.name,
    ]);
    await revisit(page, "back");

    await expect(page).toHaveURL(GARD_SEARCH);
    await expect(search).toHaveValue("Gard");
    const found = page.getByRole(...named("link", quest.name));
    await expect(found).toBeVisible();
    await click(page.getByRole(...named("button", SEARCH_COPY.clear)));
    await expect(listedGrimoires(page)).toBeVisible();
    await expect(page).toHaveURL("/grimoires");

    await revisit(page, "back");
    await expectTrail(page, HOME_COPY.heading, []);
  });
});

test.describe("use_case_view_grimoires", () => {
  test("the Grimoires page lists a grimoire with no open tasks and starts with Life pinned", async ({
    account,
    page,
    testData,
  }) => {
    const quest = await testData.quest("Garden");
    await logIn(page, account, "/grimoires");

    await expect(
      listedGrimoires(page).getByRole(...named("link", quest.name)),
    ).toBeVisible();
    await expect(
      page
        .getByRole(...named("region", GRIMOIRES_PAGE_COPY.pinned))
        .getByRole(...named("link", "Life")),
    ).toBeVisible();
    await expect(
      page.getByRole(...named("button", NEW_GRIMOIRE_COPY.open)),
    ).toBeVisible();
  });
});

test.describe("use_case_open_missing_page", () => {
  test("going Back from a missing quest brings Quests back whole", {
    tag: "@navigation-context",
  }, async ({ account, page, testData }) => {
    const quest = await testData.quest("Garden");
    await testData.task(quest, "Order seeds");
    await logIn(page, account);
    await click(page.getByRole(...named("link", GRIMOIRES_PAGE_COPY.name)));
    await expectTrail(page, GRIMOIRES_PAGE_COPY.name, [HOME_COPY.headerLink]);
    await expect(
      listedGrimoires(page).getByRole(...named("link", "Garden")),
    ).toBeVisible();
    const response = await openPage(page, "/grimoires/no-such-quest");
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
