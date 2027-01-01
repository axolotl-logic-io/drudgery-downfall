import { expect, type Page } from "@playwright/test";
import { test } from "#tests/runners/playwright/shared/fixtures.ts";
import { logIn } from "#tests/runners/playwright/shared/log-in-test-kit.ts";
import {
  click,
  open as openPage,
  press,
  revisit,
} from "#tests/runners/playwright/shared/stable/playwright.ts";
import { t } from "#tests/shared/site-text.ts";
import { named } from "#tests/shared/stable/named.ts";
import { testEssay } from "#tests/shared/test-database/data-test-kit.ts";
import { saveParagraph } from "@/server/features/essays/paragraph-writes.ts";
import { HTTP_STATUS } from "@/shared/constants/http-status.ts";
import { essayPath } from "@/web/shared/features/essays/essay-path.ts";

const GARD_SEARCH = /[?&]q=Gard(?:&|$)/u;

function trailHeading(page: Page): ReturnType<Page["getByRole"]> {
  return page
    .getByRole(...named("region", t("site.breadcrumbs")))
    .getByRole("heading", { level: 1 });
}

async function expectTrail(page: Page, heading: string, parents: readonly string[]): Promise<void> {
  await expect(trailHeading(page)).toHaveText(heading);
  const links = page.getByRole(...named("navigation", t("site.breadcrumbs"))).getByRole("link");
  await expect(links).toHaveText([...parents]);
}

function listedGoals(page: Page): ReturnType<Page["getByRole"]> {
  return page.getByRole(...named("region", t("goalsPage.all")));
}

test.describe("the browser's Back and Forward buttons", () => {
  test("the trail band stays in step with the page on Back and Forward", async ({
    account,
    page,
    testData,
  }) => {
    const goal = await testData.goal("Garden");
    await testData.task(goal, "Order seeds");
    await logIn(page, account);
    const settings = page.getByRole("banner").getByRole(...named("button", t("goal.settings")));

    await test.step("going forward through the site", async () => {
      await click(page.getByRole(...named("link", t("goalsPage.name"))));
      await expectTrail(page, t("goalsPage.name"), [t("home.heading")]);
      await expect(page).toHaveTitle(t("site.pageTitle", { page: t("goalsPage.name") }));
      await click(listedGoals(page).getByRole(...named("link", "Garden")));
      await expectTrail(page, "Garden", [t("home.heading"), t("goalsPage.name")]);
      await expect(settings).toBeVisible();
      await click(page.getByRole(...named("link", t("home.heading"))));
      await expectTrail(page, t("home.heading"), []);
      await expect(settings).toHaveCount(0);
    });

    await test.step("going back walks the trail band back", async () => {
      await revisit(page, "back");
      await expectTrail(page, "Garden", [t("home.heading"), t("goalsPage.name")]);
      await expect(settings).toBeVisible();
      await revisit(page, "back");
      await expectTrail(page, t("goalsPage.name"), [t("home.heading")]);
      await expect(settings).toHaveCount(0);
    });

    await test.step("going forward walks it forward again", async () => {
      await revisit(page, "forward");
      await expectTrail(page, "Garden", [t("home.heading"), t("goalsPage.name")]);
      await expect(settings).toBeVisible();
      await revisit(page, "forward");
      await expectTrail(page, t("home.heading"), []);
    });

    await expect(page).toHaveURL("/");
  });
});

test.describe("a search on the Goals page", () => {
  test("going Back from a found goal brings the search back, and typing added no steps to Back", async ({
    account,
    page,
    testData,
  }) => {
    const goal = await testData.goal("Garden");
    await logIn(page, account);
    await click(page.getByRole(...named("link", t("goalsPage.name"))));
    const search = page.getByRole(...named("searchbox", t("goalsPage.search")));
    await search.pressSequentially("Gard");
    await expect(page).toHaveURL(GARD_SEARCH);

    await click(page.getByRole(...named("link", goal.name)));
    await expectTrail(page, goal.name, [t("home.heading"), t("goalsPage.name")]);
    await revisit(page, "back");

    await expect(page).toHaveURL(GARD_SEARCH);
    await expect(search).toHaveValue("Gard");
    const found = page.getByRole(...named("link", goal.name));
    await expect(found).toBeVisible();
    await click(page.getByRole(...named("button", t("search.clear"))));
    await expect(listedGoals(page)).toBeVisible();
    await expect(page).toHaveURL("/goals");

    await revisit(page, "back");
    await expectTrail(page, t("home.heading"), []);
  });
});

test.describe("an address that names no goal", () => {
  test("going Back from a missing goal brings the Goals page back whole", async ({
    account,
    page,
    testData,
  }) => {
    const goal = await testData.goal("Garden");
    await testData.task(goal, "Order seeds");
    await logIn(page, account);
    await click(page.getByRole(...named("link", t("goalsPage.name"))));
    await expectTrail(page, t("goalsPage.name"), [t("home.heading")]);
    await expect(listedGoals(page).getByRole(...named("link", "Garden"))).toBeVisible();
    const response = await openPage(page, "/goals/no-such-goal");
    expect(response?.status()).toBe(HTTP_STATUS.ok);
    await expect(page.getByRole(...named("heading", t("problems.notFoundHeading")))).toBeVisible();

    await revisit(page, "back");

    await expectTrail(page, t("goalsPage.name"), [t("home.heading")]);
    await expect(page.getByRole(...named("heading", t("problems.notFoundHeading")))).toHaveCount(0);
    await expect(listedGoals(page).getByRole(...named("link", "Garden"))).toBeVisible();
  });
});

test.describe("a paragraph of an essay", () => {
  test("going Back to it from another page returns the caret to its place", async ({
    account,
    page,
    testData,
  }) => {
    const goal = await testData.goal("Delta history");
    const address = await testEssay(account.id, goal.id, "River towns");
    await saveParagraph(account.id, address, {
      place: { kind: "end" },
      text: "Levees held",
    });
    await logIn(page, account, essayPath(address));
    await click(page.getByRole(...named("link", "Levees held")));
    const field = page.getByRole(...named("textbox", t("essay.paragraphText")));
    await expect(field).toBeFocused();
    await press(field, "Home");
    await press(field, "ArrowRight");
    await click(page.getByRole(...named("link", t("home.heading"))));
    await expectTrail(page, t("home.heading"), []);

    await revisit(page, "back");
    await expect(field).toBeFocused();
    await page.keyboard.type("+");

    await expect(field).toHaveText("L+evees held");
  });
});
